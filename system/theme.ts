type RGB = [number, number, number];

function luminance(rgb: RGB) {
  const [r, g, b] = rgb.map((byte) => {
    const c = byte / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hex(rgb: RGB) {
  return (
    '#' +
    rgb
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function createTheme(color: string) {
  if (!/^#[\da-f]{6}$/i.test(color)) throw new TypeError('Expected #RRGGBB');
  const value = parseInt(color.slice(1), 16);
  const base: RGB = [value >> 16, (value >> 8) & 255, value & 255];
  const mix = (weight: number, target = 0): RGB => {
    const channel = (c: number) => Math.round((c * weight + target * (100 - weight)) / 100);
    return [channel(base[0]), channel(base[1]), channel(base[2])];
  };
  const subtle = mix(8, 255);
  const roles = { subtle, 'accent-line': mix(48, 255), brand: base, hover: mix(85), pressed: mix(70) };
  const swatches = Object.entries(roles).map(([role, rgb]) => {
    const light = luminance(rgb) + 0.05;
    const white = 1.05 / light;
    const black = light / 0.05;
    return {
      role,
      background: hex(rgb),
      foreground: white >= 4.5 ? '#FFFFFF' : '#000000',
      ratio: white >= 4.5 ? white : black,
    };
  });
  // A foreground on a pale surface is a separate role from the pressed button fill.
  const limit = (luminance(subtle) + 0.05) / 4.5 - 0.05;
  let ink = roles.pressed;
  for (let weight = 65; luminance(ink) > limit; weight -= 5) ink = mix(weight);
  const tokens: Record<string, string> = { '--ds-accent-ink': hex(ink) };
  for (const { role, background, foreground } of swatches) {
    tokens[`--ds-${role}`] = background;
    if (role === 'brand' || role === 'hover' || role === 'pressed') tokens[`--ds-on-${role}`] = foreground;
  }
  const css = `.ds-root {\n${Object.entries(tokens)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n')}\n}\n`;
  return { tokens, swatches, css };
}
