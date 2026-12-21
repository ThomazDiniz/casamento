(() => {
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(d = new Date()) {
    const year = Math.max(1980, d.getFullYear());
    const dosTime =
      ((d.getHours() & 0x1f) << 11) |
      ((d.getMinutes() & 0x3f) << 5) |
      ((d.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((year - 1980) & 0x7f) << 9) |
      (((d.getMonth() + 1) & 0x0f) << 5) |
      (d.getDate() & 0x1f);
    return { dosTime, dosDate };
  }

  function buildStoreZipBlob(files) {
    const encoder = new TextEncoder();
    const { dosTime, dosDate } = dosDateTime();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    let centralSize = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const data = file.data;
      const crc = crc32(data);
      const size = data.length;

      // Local File Header (30 bytes + filename)
      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);       // version needed: 2.0
      lv.setUint16(6, 0x0800, true);   // UTF-8 filename flag
      lv.setUint16(8, 0, true);        // compression: STORE (0)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);

      localParts.push(new Uint8Array(lh), data);

      // Central Directory Header (46 bytes + filename)
      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);       // version made by
      cv.setUint16(6, 20, true);       // version needed
      cv.setUint16(8, 0x0800, true);   // UTF-8 filename flag
      cv.setUint16(10, 0, true);       // STORE
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);

      centralParts.push(new Uint8Array(ch));
      centralSize += 46 + nameBytes.length;
      offset += 30 + nameBytes.length + size;
    }

    // End of Central Directory (22 bytes)
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
      type: "application/zip",
    });
  }

  async function downloadFilesAsZip({ entries, zipName, concurrency = 6, signal, onProgress }) {
    const total = entries.length;
    const results = new Array(total);
    let nextIndex = 0;
    let done = 0;
    let totalBytes = 0;

    async function worker() {
      while (nextIndex < total) {
        if (signal && signal.aborted) {
          throw new DOMException("Cancelado", "AbortError");
        }
        const idx = nextIndex++;
        const entry = entries[idx];
        const res = await fetch(entry.url, { signal });
        if (!res.ok) throw new Error(`Erro ao baixar ${entry.zipPath} (HTTP ${res.status})`);
        const buf = await res.arrayBuffer();
        const data = new Uint8Array(buf);
        results[idx] = { name: entry.zipPath, data };
        done++;
        totalBytes += data.length;
        if (onProgress) onProgress(done, total, totalBytes);
      }
    }

    const workers = [];
    const count = Math.min(concurrency, total);
    for (let i = 0; i < count; i++) workers.push(worker());
    await Promise.all(workers);

    if (signal && signal.aborted) {
      throw new DOMException("Cancelado", "AbortError");
    }

    const blob = buildStoreZipBlob(results);
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = zipName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return { count: total, bytes: totalBytes };
  }

  window.WeddingZip = { buildStoreZipBlob, downloadFilesAsZip };
})();
