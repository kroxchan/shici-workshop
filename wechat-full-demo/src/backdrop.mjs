// Three running-sum box passes approximate the source's CSS blur(3px).
// This works on wx Canvas implementations that do not expose context.filter.
export function blurRGBA(data, width, height, radii = [2, 2, 3]) {
  if (data.length !== width * height * 4) throw new RangeError('Invalid backdrop pixels');
  let input = new Uint8ClampedArray(data), output = new Uint8ClampedArray(data.length);
  for (const radius of radii) {
    const count = radius * 2 + 1;
    for (const horizontal of [true, false]) {
      const outer = horizontal ? height : width, length = horizontal ? width : height;
      const stride = horizontal ? 4 : width * 4;
      for (let line = 0; line < outer; line++) {
        const base = horizontal ? line * width * 4 : line * 4;
        for (let channel = 0; channel < 4; channel++) {
          let sum = 0;
          for (let k = -radius; k <= radius; k++)
            sum += input[base + Math.max(0, Math.min(length - 1, k)) * stride + channel];
          for (let n = 0; n < length; n++) {
            output[base + n * stride + channel] = sum / count;
            sum += input[base + Math.min(length - 1, n + radius + 1) * stride + channel]
              - input[base + Math.max(0, n - radius) * stride + channel];
          }
        }
      }
      [input, output] = [output, input];
    }
  }
  return input;
}

export function createBackdrop(host) {
  const canvas = host.createCanvas();canvas.width = 390;canvas.height = 844;
  const context = canvas.getContext('2d');
  let activeKey;
  return {
    reset() { activeKey = undefined; },
    draw(target, source, key) {
      if (key !== activeKey) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, 390, 844);
        context.drawImage(source, 0, 0, 390, 844);
        const pixels = context.getImageData(0, 0, 390, 844);
        pixels.data.set(blurRGBA(pixels.data, 390, 844));
        context.putImageData(pixels, 0, 0);activeKey = key;
      }
      target.drawImage(canvas, 0, 0, 390, 844);
    },
  };
}
