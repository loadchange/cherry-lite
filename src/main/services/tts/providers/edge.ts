import { createHash, randomBytes, randomUUID } from 'node:crypto'

import WebSocket, { type ClientOptions, type RawData } from 'ws'

import {
  assertSpeechRequest,
  MAX_AUDIO_BYTES,
  parseMicrosoftVoices,
  readSpeechResponse,
  REQUEST_TIMEOUT_MS,
  speechFetch,
  speechSsml,
  withSpeechTimeout
} from './common'
import { type TtsAudio, type TtsProvider, TtsProviderError, type TtsSynthesisRequest } from './types'

// Edge Read Aloud protocol identifiers, publicly sent by the browser (not user credentials).
// Protocol reference: https://github.com/rany2/edge-tts ; no library code is vendored.
const CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const EDGE_VERSION = '143.0.3650.75'
const SPEECH_HOST = 'api.msedgeservices.com'
const WSS_PATH = '/tts/cognitiveservices/websocket/v1'
const VOICES_PATH = '/tts/cognitiveservices/voices/list'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'
const WINDOWS_FILE_TIME_EPOCH = 11644473600n
const TOKEN_PREFIX = Buffer.from(
  'Q29weXJpZ2h0IChDKSBNaWNyb3NvZnQgQ29ycG9yYXRpb24uIEFsbCByaWdodHMgcmVzZXJ2ZWQu',
  'base64'
)
const COEFFICIENTS = [
  [0xe82e91b1, 0xb32700d0],
  [0x44de24c6, 0x88dff51d],
  [0x3beb65bc, 0x29514038],
  [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5],
  [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6],
  [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da],
  [0xda79fa60, 0x207cc464],
  [0xbed20560, 0x3c3c74f3],
  [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1],
  [0xcb49e3c6, 0xc5626167]
] as const

const mul = Math.imul
const rol16 = (value: number) => ((value << 16) | (value >>> 16)) >>> 0

function edgeCs64Digest(data: Buffer, shaDigest: Buffer): Buffer {
  const keyA = (shaDigest.readUInt32LE(0) | 1) >>> 0
  const keyB = (shaDigest.readUInt32LE(4) | 1) >>> 0
  const factors = [mul(keyA, 0x82893933) >>> 0, mul(keyB, 0x82893933) >>> 0]
  const terms: number[] = COEFFICIENTS.map(([coefficient], index) => mul(coefficient, factors[index % 2]) >>> 0)
  const offsets: number[] = COEFFICIENTS.map(([, offset]) => offset)

  const padded = Buffer.alloc(Math.ceil((data.length + 1) / 8) * 8)
  padded.set(data, 1)
  for (let index = 0; index < padded.length / 4; index++) {
    const word = padded.readUInt32LE(index * 4)
    let term = mul(word, index % 2 === 0 ? keyA : keyB)
    let offset = mul(rol16(word), index % 2 === 0 ? 0xef0569fb : 0xc31713db)
    if (index === 0) {
      term = (term + mul(0xf2f90b1a, factors[0])) >>> 0
      offset = (offset + 0x0b1a0000) >>> 0
    }
    terms.push(term >>> 0)
    offsets.push(offset >>> 0)
  }

  let swapAcc = 0
  let swapLast = 0
  let state = 0
  let acc = 0
  for (let index = 0; index < terms.length; index += 2) {
    const x = terms[index]
    const y = terms[index + 1]
    let t = rol16((offsets[index] + x) >>> 0)
    let q = mul(t, 0x76f50f34)
    swapAcc += (mul(rol16(q), 0xc3efea97) + q) >>> 0

    t = rol16((offsets[index + 1] + y) >>> 0)
    q = mul(t, 0x1881ce3c)
    swapLast = (mul(rol16(q), 0x35bd1ec9) + q) >>> 0
    swapAcc = (swapAcc + swapLast) >>> 0

    state = (mul(state, keyA) + x) >>> 0
    for (const constant of [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83]) {
      state = mul(rol16(state), constant) >>> 0
    }
    acc += state

    t = (mul(state, keyB) + y) >>> 0
    t = mul(rol16(t), 0xa27416f5) >>> 0
    t = mul(rol16(t), 0xd38396ff) >>> 0
    state = mul(rol16(mul(rol16(t), 0x7c932b89)), 0xbfa49f69) >>> 0
    acc = (acc + state) >>> 0
  }

  const result = Buffer.allocUnsafe(8)
  result.writeUInt32LE((swapLast ^ state) >>> 0, 0)
  result.writeUInt32LE((swapAcc ^ acc) >>> 0, 4)
  return result
}

export function edgeSecurityToken(now: number): string {
  const epochSeconds = BigInt(Math.floor(now / 1000)) + WINDOWS_FILE_TIME_EPOCH
  const roundedSeconds = epochSeconds - (epochSeconds % 300n)
  const ticks = roundedSeconds * 10000000n
  const data = Buffer.from(`${ticks}${CLIENT_TOKEN}`, 'ascii')
  const digest = createHash('sha256').update(TOKEN_PREFIX).update(data).digest()
  const cs64 = edgeCs64Digest(data, digest)
  return `${cs64.toString('hex').toUpperCase()}-${digest.toString('hex').toUpperCase()}`
}

function edgeTimestamp(now: number): string {
  const parts = new Date(now).toUTCString().split(' ')
  return `${parts[0].slice(0, 3)} ${parts[2]} ${parts[1]} ${parts[3]} ${parts[4]} GMT+0000 (Coordinated Universal Time)`
}

export function parseEdgeAudioFrame(data: Uint8Array): Uint8Array | null {
  const frame = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  if (frame.length < 2) throw new TtsProviderError('invalid-response')
  const headerLength = frame.readUInt16BE(0)
  if (headerLength > frame.length - 2) throw new TtsProviderError('invalid-response')
  const headers = frame.subarray(2, headerLength + 2).toString('utf8')
  if (!/(?:^|\r\n)Path:audio(?:\r\n|$)/i.test(headers)) throw new TtsProviderError('invalid-response')
  const audio = frame.subarray(headerLength + 2)
  if (!audio.length) return null
  if (!/(?:^|\r\n)Content-Type:audio\/mpeg(?:\r\n|$)/i.test(headers)) throw new TtsProviderError('invalid-response')
  return audio
}

type EdgeOptions = {
  connect?: (url: string, options: ClientOptions) => WebSocket
  now?: () => number
  timeoutMs?: number
}

class EdgeHandshakeError extends TtsProviderError {
  constructor(readonly serverDate?: number) {
    super('auth')
  }
}

function rawBuffer(data: RawData): Buffer {
  return Array.isArray(data) ? Buffer.concat(data) : Buffer.isBuffer(data) ? data : Buffer.from(data)
}

export function createEdgeTtsProvider(options: EdgeOptions = {}): TtsProvider {
  const now = options.now ?? Date.now
  const connect = options.connect ?? ((url, config) => new WebSocket(url, config))

  async function synthesizeOnce(
    request: TtsSynthesisRequest,
    signal: AbortSignal,
    clockOffset: number
  ): Promise<TtsAudio> {
    signal.throwIfAborted()
    const timestamp = now() + clockOffset
    const connectionId = randomUUID().replaceAll('-', '')
    const url = `wss://${SPEECH_HOST}${WSS_PATH}?Ocp-Apim-Subscription-Key=${CLIENT_TOKEN}&Sec-MS-GEC=${edgeSecurityToken(timestamp)}&Sec-MS-GEC-Version=2-${EDGE_VERSION}&ConnectionId=${connectionId}`
    return new Promise((resolve, reject) => {
      const socket = connect(url, {
        host: 'speech.platform.bing.com',
        handshakeTimeout: 15_000,
        maxPayload: MAX_AUDIO_BYTES,
        followRedirects: false,
        // ws calls the Node http(s).request methods at connection time. The app's
        // NodeProxyController supplies HTTP/SOCKS routing and proxy-env bypasses.
        headers: {
          'User-Agent': USER_AGENT,
          Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br, zstd',
          Cookie: `muid=${randomBytes(16).toString('hex').toUpperCase()};`
        }
      })
      let settled = false
      let total = 0
      const chunks: Uint8Array[] = []
      const finish = (error?: Error) => {
        if (settled) return
        settled = true
        signal.removeEventListener('abort', abort)
        // Keep the error listener through teardown: terminate() while CONNECTING emits an error.
        socket.terminate()
        if (error) reject(error)
        else if (!total) reject(new TtsProviderError('invalid-response'))
        else resolve({ audio: Buffer.concat(chunks, total), mimeType: 'audio/mpeg' })
      }
      const abort = () => finish(new DOMException('Speech canceled', 'AbortError'))
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()

      socket.on('error', () => finish(new TtsProviderError('network')))
      socket.on('close', () => finish(new TtsProviderError('invalid-response')))
      socket.on('unexpected-response', (_req, response) => {
        const status = response.statusCode
        const serverDate = response.headers.date ? Date.parse(response.headers.date) : undefined
        response.destroy()
        finish(
          status === 403
            ? new EdgeHandshakeError(serverDate)
            : new TtsProviderError(status === 429 ? 'rate-limit' : 'network')
        )
      })
      socket.on('open', () => {
        if (settled) return
        const stamp = edgeTimestamp(timestamp)
        socket.send(
          `X-Timestamp:${stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n${JSON.stringify({ context: { synthesis: { audio: { metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' }, outputFormat: 'audio-24khz-48kbitrate-mono-mp3' } } } })}\r\n`
        )
        socket.send(
          `X-RequestId:${connectionId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp}Z\r\nPath:ssml\r\n\r\n${speechSsml(request)}`
        )
      })
      socket.on('message', (data, binary) => {
        if (settled) return
        try {
          const buffer = rawBuffer(data)
          if (!binary) {
            if (/(?:^|\r\n)Path:turn.end(?:\r\n|$)/i.test(buffer.toString('utf8'))) finish()
            return
          }
          const audio = parseEdgeAudioFrame(buffer)
          if (!audio) return
          total += audio.byteLength
          if (total > MAX_AUDIO_BYTES) throw new TtsProviderError('too-large')
          chunks.push(audio)
        } catch {
          finish(new TtsProviderError(total > MAX_AUDIO_BYTES ? 'too-large' : 'invalid-response'))
        }
      })
    })
  }

  return {
    capabilities: { maxTextBytes: 3000, voices: true, rate: true, ssml: true },
    async listVoices(_config, signal) {
      const endpoint = `https://${SPEECH_HOST}${VOICES_PATH}?Ocp-Apim-Subscription-Key=${CLIENT_TOKEN}&Sec-MS-GEC=${edgeSecurityToken(now())}&Sec-MS-GEC-Version=2-${EDGE_VERSION}`
      return withSpeechTimeout(signal, async (requestSignal) => {
        const response = await speechFetch(endpoint, {
          signal: requestSignal,
          redirect: 'error',
          headers: {
            'User-Agent': USER_AGENT,
            Accept: '*/*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br, zstd',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
            Cookie: `muid=${randomBytes(16).toString('hex').toUpperCase()};`
          }
        })
        return parseMicrosoftVoices(await readSpeechResponse(response, 2 * 1024 * 1024))
      })
    },
    async synthesize(request, _config, signal) {
      assertSpeechRequest(request, this.capabilities.maxTextBytes, true)
      return withSpeechTimeout(
        signal,
        async (requestSignal) => {
          try {
            return await synthesizeOnce(request, requestSignal, 0)
          } catch (error) {
            if (!(error instanceof EdgeHandshakeError) || !error.serverDate || !Number.isFinite(error.serverDate))
              throw error
            requestSignal.throwIfAborted()
            // One retry only, using the TLS-authenticated service's clock for its token window.
            return synthesizeOnce(request, requestSignal, error.serverDate - now())
          }
        },
        options.timeoutMs ?? REQUEST_TIMEOUT_MS
      )
    }
  }
}

export const edgeTtsProvider = createEdgeTtsProvider()
