import React, { useMemo } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";
import type { Term } from "./types";
import { technicalTermSegments } from "./technicalTerms.mjs";

type Props = Omit<TextProps, "children" | "onPress"> & {
  text: string;
  terms: readonly Term[];
  onSelect: (term: Term) => void;
  large?: boolean;
};

/** Inline help keeps the sentence, units and punctuation exactly as written. */
export default function TechnicalInstruction({ text, terms, onSelect, large = false, style, ...rest }: Props) {
  const segments = useMemo(() => technicalTermSegments(text, terms), [text, terms]);
  return <Text {...rest} style={[styles.instruction, large && styles.large, style]}>
    {segments.map((segment, index) => segment.term ? <Text
      key={`${index}:${segment.term.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Explain ${segment.text}`}
      accessibilityHint={`Opens the ${segment.term.title} lesson. Your cooking step stays in place.`}
      onPress={() => onSelect(segment.term!)}
      style={styles.term}
    >{segment.text}</Text> : segment.text)}
  </Text>;
}

const styles = StyleSheet.create({
  instruction: { color: "#243D56", fontSize: 24, lineHeight: 35 },
  large: { fontSize: 31, lineHeight: 42 },
  term: { color: "#245A83", textDecorationLine: "underline", textDecorationStyle: "solid", fontWeight: "600" },
});
