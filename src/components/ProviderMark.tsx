// A provider's logo in one color. Pictures, not drawn paths: an SVG library is
// native code, and these have to reach phones over the air.
import { Image, Text, type ImageSourcePropType, type ColorValue } from 'react-native';
import { Icon } from './Icon';

const MARKS: Record<string, ImageSourcePropType> = {
  claude: require('../../assets/providers/claude.png'),
  codex: require('../../assets/providers/codex.png'),
  gemini: require('../../assets/providers/gemini.png'),
  grok: require('../../assets/providers/grok.png'),
  opencode: require('../../assets/providers/opencode.png'),
};

export function ProviderMark({ provider, size, color }: { provider: string; size: number; color: ColorValue }) {
  const mark = MARKS[provider || 'claude'];
  if (!mark) return <Icon name="sparkles" size={size} color={color} fallback={<Text style={{ fontSize: size * 0.8, color }}>✦</Text>} />;
  return <Image source={mark} style={{ width: size, height: size, tintColor: color }} accessible={false} />;
}
