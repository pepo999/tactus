/** A small in-place complex FFT (radix 2), for the pitch track of the transcription. Pure. */
export interface Fft {
  readonly size: number;
  /** Forward transform of `re + i im`, in place. The inverse is the forward one with `re` and `im` exchanged, divided by `size`. */
  run(re: Float64Array, im: Float64Array): void;
}

export function createFft(size: number): Fft {
  if (size < 2 || (size & (size - 1)) !== 0) throw new RangeError('The size of an FFT must be a power of two');
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = Math.sin((2 * Math.PI * i) / size);
  }
  const bits = Math.log2(size);
  const reversed = new Uint32Array(size);
  for (let i = 0; i < size; i++) reversed[i] = ((reversed[i >> 1] as number) >> 1) | ((i & 1) << (bits - 1));
  return {
    size,
    run(re, im) {
      for (let i = 0; i < size; i++) {
        const j = reversed[i] as number;
        if (j <= i) continue;
        const a = re[i] as number;
        re[i] = re[j] as number;
        re[j] = a;
        const b = im[i] as number;
        im[i] = im[j] as number;
        im[j] = b;
      }
      for (let half = 1; half < size; half *= 2) {
        const step = size / (2 * half);
        for (let start = 0; start < size; start += 2 * half) {
          for (let k = 0; k < half; k++) {
            const c = cos[k * step] as number;
            const s = sin[k * step] as number;
            const lo = start + k;
            const hi = lo + half;
            const x = (re[hi] as number) * c + (im[hi] as number) * s;
            const y = (im[hi] as number) * c - (re[hi] as number) * s;
            re[hi] = (re[lo] as number) - x;
            im[hi] = (im[lo] as number) - y;
            re[lo] = (re[lo] as number) + x;
            im[lo] = (im[lo] as number) + y;
          }
        }
      }
    },
  };
}
