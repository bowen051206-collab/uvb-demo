// Uncompressed ZIP with UTF-8 entry names. Only the explicitly selected files go in it.
function proposalZip(files) {
  const encoder = new TextEncoder()
  const crcTable = Uint32Array.from({length:256}, (_, byte) => {
    for (let i=0; i<8; i++) byte = (byte>>>1) ^ ((byte&1) ? 0xedb88320 : 0)
    return byte
  })
  function crc32(bytes) {
    let crc = 0xffffffff
    for (const byte of bytes) crc = (crc>>>8) ^ crcTable[(crc^byte)&255]
    return (crc^0xffffffff)>>>0
  }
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
    const crc=crc32(bytes)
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
