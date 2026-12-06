import React from "react";
import { Pressable, Text, View } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useTheme, base } from "./theme";
import { Icon } from "./components";
export function DateField({
  label,
  value,
  onChange,
  time = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  time?: boolean;
}) {
  const t = useTheme();
  const initial = new Date(time ? value : `${value}T12:00:00`);
  const date = Number.isNaN(initial.getTime()) ? new Date() : initial;
  function select() {
    DateTimePickerAndroid.open({
      value: date,
      mode: "date",
      onChange: (event, selected) => {
        if (event.type !== "set" || !selected) return;
        if (time) {
          DateTimePickerAndroid.open({
            value: date,
            mode: "time",
            is24Hour: true,
            onChange: (event, clock) => {
              if (event.type !== "set" || !clock) return;
              selected.setHours(clock.getHours(), clock.getMinutes(), 0, 0);
              onChange(selected.toISOString());
            },
          });
        } else
          onChange(
            `${selected.getFullYear()}-${String(selected.getMonth() + 1).padStart(2, "0")}-${String(selected.getDate()).padStart(2, "0")}`,
          );
      },
    });
  }
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontSize: 13, fontWeight: "600", color: t.text }}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={select}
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
        <Text style={{ color: t.text, fontSize: 14 }}>
          {time ? date.toLocaleString() : value}
        </Text>
        <Icon name="calendar" size={18} />
      </Pressable>
      {time && (
        <Text style={[base.small, { color: t.muted }]}>
          Shown in your device’s local timezone.
        </Text>
      )}
    </View>
  );
}
