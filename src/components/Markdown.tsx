// An agent's reply, formatted: headings, lists, quotes, code, bold, italic and
// links. The parsing lives in src/lib/markdown.ts.
import { useMemo } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { parseMarkdown, type Block, type Span } from '../lib/markdown';
import { theme, radius, space } from '../lib/theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

// Sketches and diagrams an agent draws for the Mac app. A phone can't draw
// them, so it says what's there instead of dumping the source.
const DRAWN_ON_MAC: Record<string, string> = { html: 'Sketch', mermaid: 'Diagram', slack: '', email: '', draft: '' };

export function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <View style={styles.wrap}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </View>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading':
      return (
        <Text style={[styles.text, styles.heading, block.level === 1 && styles.h1, block.level === 3 && styles.h3]} accessibilityRole="header">
          <Spans spans={block.spans} />
        </Text>
      );
    case 'para':
      return (
        <Text style={styles.text}>
          <Spans spans={block.spans} />
        </Text>
      );
    case 'item':
      return (
        <View style={[styles.item, { paddingLeft: block.depth * 16 }]}>
          <Text style={[styles.text, styles.marker]}>{block.marker}</Text>
          <Text style={[styles.text, styles.itemText]}>
            <Spans spans={block.spans} />
          </Text>
        </View>
      );
    case 'quote':
      return (
        <View style={styles.quote}>
          <Text style={[styles.text, styles.quoteText]}>
            <Spans spans={block.spans} />
          </Text>
        </View>
      );
    case 'rule':
      return <View style={styles.rule} />;
    case 'code': {
      const drawn = DRAWN_ON_MAC[block.lang];
      if (drawn) return <Text style={styles.note}>{drawn}, shown in Threadbear on your Mac</Text>;
      return (
        // Long lines scroll sideways instead of wrapping, so code keeps its shape.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.code} contentContainerStyle={styles.codeContent}>
          <Text style={styles.codeText} selectable>
            {block.text}
          </Text>
        </ScrollView>
      );
    }
  }
}

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((s, i) => {
        const href = s.href;
        return (
          <Text
            key={i}
            style={[s.bold && styles.bold, s.italic && styles.italic, s.code && styles.inlineCode, href && styles.link]}
            {...(href ? { accessibilityRole: 'link' as const, onPress: () => Linking.openURL(href).catch(() => {}) } : {})}
          >
            {s.text}
          </Text>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  text: { fontSize: 15, lineHeight: 21, color: theme.ink },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700', marginTop: 2 },
  h1: { fontSize: 18, lineHeight: 24 },
  h3: { fontSize: 15, lineHeight: 21 },
  item: { flexDirection: 'row', gap: space.xs, marginTop: -4 },
  marker: { minWidth: 14, color: theme.muted, fontVariant: ['tabular-nums'] },
  itemText: { flex: 1 },
  quote: { borderLeftWidth: 2, borderLeftColor: theme.line, paddingLeft: space.sm },
  quoteText: { color: theme.muted },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginVertical: 2 },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  inlineCode: { fontFamily: MONO, fontSize: 13.5 },
  link: { textDecorationLine: 'underline' },
  code: { flexGrow: 0, backgroundColor: theme.bg, borderRadius: radius.sm },
  codeContent: { padding: space.sm },
  codeText: { fontFamily: MONO, fontSize: 12.5, lineHeight: 18, color: theme.ink },
  note: { fontSize: 13, color: theme.muted, fontStyle: 'italic' },
});
