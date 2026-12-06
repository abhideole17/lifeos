import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  TextInput,
  ScrollView,
  type TextInputProps,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, base } from "./theme";
export type IconName = React.ComponentProps<typeof Feather>["name"];
export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const t = useTheme();
  return <Feather name={name} size={size} color={color || t.purple} />;
}
export function Card({
  children,
  style,
}: React.PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.panel,
          borderColor: t.line,
          borderWidth: 1,
          borderRadius: 22,
          padding: 18,
          gap: 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Label({ children }: React.PropsWithChildren) {
  const t = useTheme();
  return <Text style={[base.label, { color: t.muted }]}>{children}</Text>;
}
export function Heading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={base.between}>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={[base.h1, { color: t.text }]}>{title}</Text>
        {subtitle && (
          <Text style={[base.body, { color: t.muted }]}>{subtitle}</Text>
        )}
      </View>
      {action}
    </View>
  );
}
export function Button({
  title,
  onPress,
  icon,
  secondary = false,
  danger = false,
  busy = false,
  disabled = false,
  compact = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  secondary?: boolean;
  danger?: boolean;
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
  testID?: string;
}) {
  const t = useTheme();
  const color = danger ? t.red : secondary ? t.purple : t.onAccent;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: danger
            ? t.red + "14"
            : secondary
              ? t.soft
              : t.purple,
          borderRadius: 13,
          paddingHorizontal: compact ? 12 : 18,
          minHeight: compact ? 40 : 50,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          opacity: disabled || busy ? 0.55 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : icon ? (
        <Icon name={icon} color={color} size={17} />
      ) : null}
      <Text style={{ color, fontSize: compact ? 12 : 14, fontWeight: "700" }}>
        {title}
      </Text>
    </Pressable>
  );
}
export function IconButton({
  name,
  label,
  onPress,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 14,
        backgroundColor: t.soft,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={name} />
    </Pressable>
  );
}
export function Empty({
  icon = "inbox",
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 30 }}>
      <View style={{ padding: 14, borderRadius: 18, backgroundColor: t.soft }}>
        <Icon name={icon} size={27} />
      </View>
      <Text style={[base.h2, { color: t.text, textAlign: "center" }]}>
        {title}
      </Text>
      <Text style={[base.body, { color: t.muted, textAlign: "center" }]}>
        {body}
      </Text>
      {action}
    </Card>
  );
}
export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontSize: 13, fontWeight: "600", color: t.text }}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.muted}
        selectionColor={t.purple}
        style={[
          {
            backgroundColor: t.bg,
            borderColor: error ? t.red : t.line,
            borderWidth: 1,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            minHeight: 49,
            fontSize: 14,
            color: t.text,
          },
          props.multiline && { minHeight: 85, textAlignVertical: "top" },
        ]}
        {...props}
      />
      {error && <Text style={{ fontSize: 12, color: t.red }}>{error}</Text>}
    </View>
  );
}
export interface Option {
  label: string;
  value: string;
}
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontSize: 13, fontWeight: "600", color: t.text }}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={[
          base.between,
          {
            backgroundColor: t.bg,
            borderColor: t.line,
            borderWidth: 1,
            borderRadius: 12,
            padding: 14,
            minHeight: 49,
          },
        ]}
      >
        <Text style={{ color: t.text, flex: 1 }}>
          {options.find((o) => o.value === value)?.label || "Choose an option"}
        </Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={17} />
      </Pressable>
      {open && (
        <View
          style={{
            borderColor: t.line,
            borderWidth: 1,
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <ScrollView
            nestedScrollEnabled
            style={{ maxHeight: 240 }}
            keyboardShouldPersistTaps="handled"
          >
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                style={{
                  padding: 14,
                  minHeight: 46,
                  backgroundColor: value === option.value ? t.soft : t.panel,
                }}
              >
                <Text
                  style={{ color: value === option.value ? t.purple : t.text }}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
export function Segments({
  items,
  value,
  onChange,
}: {
  items: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: t.line,
        borderRadius: 13,
        padding: 4,
        gap: 3,
      }}
    >
      {items.map((item) => (
        <Pressable
          key={item.value}
          accessibilityRole="button"
          accessibilityState={{ selected: value === item.value }}
          onPress={() => onChange(item.value)}
          style={{
            flex: 1,
            borderRadius: 10,
            minHeight: 37,
            padding: 8,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: value === item.value ? t.panel : "transparent",
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              color: value === item.value ? t.text : t.muted,
            }}
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Progress({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        height: 6,
        borderRadius: 5,
        backgroundColor: t.line,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 6,
          borderRadius: 5,
          width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`,
          backgroundColor: color || t.purple,
        }}
      />
    </View>
  );
}
export function Row({
  icon,
  title,
  subtitle,
  right,
  color,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  color?: string;
  onPress?: () => void;
}) {
  const t = useTheme();
  const inner = (
    <View style={[base.row, { paddingVertical: 9 }]}>
      <View
        style={{
          width: 41,
          height: 41,
          borderRadius: 13,
          backgroundColor: (color || t.purple) + "15",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} color={color} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          numberOfLines={2}
          style={{ fontSize: 14, color: t.text, fontWeight: "600" }}
        >
          {title}
        </Text>
        {subtitle && (
          <Text numberOfLines={2} style={[base.small, { color: t.muted }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
    >
      {inner}
    </Pressable>
  ) : (
    inner
  );
}
