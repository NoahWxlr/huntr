import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Block, InlineSpan } from "./markdown";

// Clean single-column resume template. Helvetica is built into react-pdf, so
// no font files are needed and output is deterministic.

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    lineHeight: 1.45,
    color: "#1a1a1a",
    paddingVertical: 42,
    paddingHorizontal: 48,
  },
  h1: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1.3,
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  h2: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: 14,
    marginBottom: 4,
    paddingBottom: 2,
    borderBottomWidth: 0.75,
    borderBottomColor: "#999999",
  },
  h3: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    marginTop: 8,
    marginBottom: 2,
  },
  paragraph: { marginBottom: 4 },
  bulletRow: { flexDirection: "row", marginBottom: 2, paddingLeft: 6 },
  bulletGlyph: { width: 10 },
  bulletText: { flex: 1 },
  bold: { fontFamily: "Helvetica-Bold" },
  italic: { fontFamily: "Helvetica-Oblique" },
});

function Spans({ spans }: { spans: InlineSpan[] }) {
  return (
    <>
      {spans.map((s, i) => (
        <Text key={i} style={s.bold ? styles.bold : s.italic ? styles.italic : undefined}>
          {s.text}
        </Text>
      ))}
    </>
  );
}

export function ResumeDocument({ blocks }: { blocks: Block[] }) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        {blocks.map((block, i) => {
          switch (block.type) {
            case "h1":
              return (
                <Text key={i} style={styles.h1}>
                  <Spans spans={block.spans} />
                </Text>
              );
            case "h2":
              return (
                <Text key={i} style={styles.h2}>
                  <Spans spans={block.spans} />
                </Text>
              );
            case "h3":
              return (
                <Text key={i} style={styles.h3}>
                  <Spans spans={block.spans} />
                </Text>
              );
            case "bullet":
              return (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bulletGlyph}>•</Text>
                  <Text style={styles.bulletText}>
                    <Spans spans={block.spans} />
                  </Text>
                </View>
              );
            default:
              return (
                <Text key={i} style={styles.paragraph}>
                  <Spans spans={block.spans} />
                </Text>
              );
          }
        })}
      </Page>
    </Document>
  );
}
