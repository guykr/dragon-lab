import { look, remember, type Shot } from './looker.ts'

const memory = remember()
self.onmessage = ({ data }: MessageEvent<Shot>) => self.postMessage(look(data, memory))
