const proposalCrcTable = Uint32Array.from({length:256}, (_, byte) => {
  for (let i=0; i<8; i++) byte = (byte>>>1) ^ ((byte&1) ? 0xedb88320 : 0)
  return byte
})

function proposalCrc(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc>>>8) ^ proposalCrcTable[(crc^byte)&255]
  return (crc^0xffffffff)>>>0
}

// Uncompressed ZIP with UTF-8 entry names. Only the explicitly selected files go in it.
function proposalZip(files) {
  const encoder = new TextEncoder()
  function header(length, signature) {
    const view = new DataView(new ArrayBuffer(length))
    view.setUint32(0,signature,true)
    return view
  }
  let offset=0
  let directorySize=0
  const content=[]
  const directory=[]
  if (files.length>65535) throw Error('ZIP entry count overflow')
  for (const [name,bytes] of files) {
    const entry = encoder.encode(name)
    const length = bytes.length
    if (length>0xffffffff || entry.length>65535) throw Error('ZIP entry size overflow')
    const crc=proposalCrc(bytes)
    const local=header(30,0x04034b50)
    local.setUint16(4,20,true)
    local.setUint16(6,0x0800,true)
    local.setUint16(12,33,true)
    local.setUint32(14,crc,true)
    local.setUint32(18,length,true)
    local.setUint32(22,length,true)
    local.setUint16(26,entry.length,true)
    const central=header(46,0x02014b50)
    central.setUint16(4,20,true)
    central.setUint16(6,20,true)
    central.setUint16(8,0x0800,true)
    central.setUint16(14,33,true)
    central.setUint32(16,crc,true)
    central.setUint32(20,length,true)
    central.setUint32(24,length,true)
    central.setUint16(28,entry.length,true)
    central.setUint32(42,offset,true)
    content.push(local.buffer,entry,bytes)
    directory.push(central.buffer,entry)
    offset += local.byteLength+entry.length+length
    directorySize += central.byteLength+entry.length
    if (offset+directorySize>0xffffffff) throw Error('ZIP size overflow')
  }
  const end=header(22,0x06054b50)
  end.setUint16(8,files.length,true)
  end.setUint16(10,files.length,true)
  end.setUint32(12,directorySize,true)
  end.setUint32(16,offset,true)
  return new Blob([...content,...directory,end.buffer],{type:'application/zip'})
}

// Read the proposal bundle format produced by this page, with no extraction or network I/O.
function readProposalZip(buffer) {
  const view = new DataView(buffer)
  const size = buffer.byteLength
  const decoder = new TextDecoder('utf-8',{fatal:true})
  const entries = new Map()
  const names = new Set()
  const invalid = '无法读取投稿 ZIP。请使用本站导出的提案 ZIP，或单独导入 proposal.json。'
  if (size<22 || size>128*1024*1024) throw Error(invalid)
  const end=size-22
  if (view.getUint32(end,true)!==0x06054b50 || view.getUint32(end+4,true)!==0 ||
      view.getUint16(end+20,true)!==0) throw Error(invalid)
  const count=view.getUint16(end+10,true)
  const central=view.getUint32(end+16,true)
  if (!count || count>256 || view.getUint16(end+8,true)!==count ||
      central+view.getUint32(end+12,true)!==end) throw Error(invalid)

  let offset=0
  let index=central
  while (index<end) {
    if (index+46>end || view.getUint32(index,true)!==0x02014b50 || view.getUint32(index+42,true)!==offset ||
        offset+30>central || view.getUint32(offset,true)!==0x04034b50) throw Error(invalid)
    if (view.getUint16(offset+6,true)!==0x800 || view.getUint16(offset+8,true)!==0 ||
        view.getUint16(index+8,true)!==0x800 || view.getUint16(index+10,true)!==0) throw Error(invalid)
    const length=view.getUint32(offset+18,true)
    const checksum=view.getUint32(offset+14,true)
    const nameLength=view.getUint16(offset+26,true)
    const dataOffset=offset+30+nameLength+view.getUint16(offset+28,true)
    const next=index+46+nameLength+view.getUint16(index+30,true)+view.getUint16(index+32,true)
    if (next>end || dataOffset+length>central || view.getUint32(offset+22,true)!==length ||
        view.getUint32(index+20,true)!==length || view.getUint32(index+24,true)!==length ||
        view.getUint32(index+16,true)!==checksum || view.getUint16(index+28,true)!==nameLength) throw Error(invalid)
    const name=decoder.decode(new Uint8Array(buffer,offset+30,nameLength))
    if (name!==decoder.decode(new Uint8Array(buffer,index+46,nameLength)) || names.has(name.toLowerCase()) ||
        (name!=='proposal.json' && !/^audio\/[^/\\:\x00-\x1f]+\.(wav|mp3|m4a|ogg|flac|aac|webm|mp4|mov|mkv)$/i.test(name))) throw Error(invalid)
    const bytes=new Uint8Array(buffer,dataOffset,length)
    if (proposalCrc(bytes)!==checksum) throw Error(invalid)
    names.add(name.toLowerCase())
    entries.set(name,bytes)
    index=next
    offset=dataOffset+length
  }
  if (index!==end || offset!==central || entries.size!==count || !entries.has('proposal.json')) throw Error(invalid)
  const files=[]
  for (const [name,bytes] of entries) {
    if (name!=='proposal.json') files.push(new File([bytes],name.slice('audio/'.length)))
  }
  return {text:decoder.decode(entries.get('proposal.json')),files}
}
