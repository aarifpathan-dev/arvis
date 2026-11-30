import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { SPEECH_TOKEN_VERSION, speechToken } from './speechToken.ts';

const VOICE = 'en-US-JennyNeural';
const TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';

function escapeSsml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function timestamp(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export async function synthesizeSpeech(raw: string): Promise<Buffer> {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!text) throw new Error('Nothing to speak.');
  const connectionId = randomUUID().replace(/-/g, '');
  const url =
    'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1' +
    `?TrustedClientToken=${TOKEN}&Sec-MS-GEC=${speechToken()}&Sec-MS-GEC-Version=${SPEECH_TOKEN_VERSION}&ConnectionId=${connectionId}`;
  const socket = new WebSocket(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
    },
  });
  const audio: Uint8Array[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('Voice timed out.'));
    }, 12_000);
    const fail = (error: Error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    };
    socket.once('error', () => fail(new Error('Voice link failed.')));
    socket.once('open', () => {
      const config = `X-Timestamp:${timestamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`;
      const ssml =
        `X-RequestId:${randomUUID()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${timestamp()}\r\nPath:ssml\r\n\r\n` +
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
        `<voice name='${VOICE}'><prosody pitch='+8%' rate='-6%'>${escapeSsml(text)}</prosody></voice></speak>`;
      socket.send(config);
      socket.send(ssml);
    });
    socket.on('message', (data, isBinary) => {
      const frame = readFrame(asBuffer(data), isBinary);
      if (!frame) return;
      if (frame.path === 'audio' && frame.body.length > 0) audio.push(frame.body);
      if (frame.path === 'turn.end') {
        clearTimeout(timer);
        socket.close();
        if (audio.length === 0) {
          reject(new Error('Voice returned silence.'));
          return;
        }
        resolve(Buffer.concat(audio.map((chunk) => Buffer.from(chunk))));
      }
    });
  });
}

function asBuffer(data: Buffer | ArrayBuffer | Buffer[]): Buffer {
  if (Buffer.isBuffer(data)) return data;
  if (Array.isArray(data)) return Buffer.concat(data);
  return Buffer.from(new Uint8Array(data));
}

function readFrame(bytes: Buffer, isBinary: boolean): { path: string; body: Uint8Array } | null {
  let header = '';
  let body = new Uint8Array();
  if (isBinary && bytes.length >= 2) {
    const length = bytes.readUInt16BE(0);
    header = bytes.subarray(2, 2 + length).toString('utf8');
    body = Uint8Array.from(bytes.subarray(2 + length));
  } else {
    const raw = bytes.toString('utf8');
    const split = raw.indexOf('\r\n\r\n');
    header = split === -1 ? raw : raw.slice(0, split);
  }
  const path = /Path:\s*([^\r\n]+)/.exec(header)?.[1]?.trim() ?? '';
  return { path, body };
}
