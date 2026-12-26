import React from "react";
import { FreezerFoodNameField } from "./FreezerFoodNameField";
import type { FreezerStorageUnit } from "../../services/freezerStorage";
import { FreezerStoragePicker } from "./FreezerStoragePicker";
import { BestBeforePicker } from "./BestBeforePicker";
import { Pressable, Text, TextInput, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";
import { validateFreezerItemDraft, type FreezerItemDraft } from "../../utils/freezerItem";

type Props = {
  message: string | null;
  storageUnits: FreezerStorageUnit[];
  draft: FreezerItemDraft;
  editing: boolean;
  saving: boolean;
  onChange: (draft: FreezerItemDraft) => void;
  onSubmit: () => void;
};

export function MyFreezerItemForm({ message, storageUnits, draft, editing, saving, onChange, onSubmit }: Props) {
  const nameInput = React.useRef<TextInput>(null);
  const quantityInput = React.useRef<TextInput>(null);
  const [attempted, setAttempted] = React.useState(false);
  const validation = validateFreezerItemDraft(draft);
  const error = attempted && !validation.ok ? validation : null;
  const submit = () => {
    setAttempted(true);
    if (validation.ok) return onSubmit();
    if (validation.field === "name") nameInput.current?.focus();
    if (validation.field === "quantity") quantityInput.current?.focus();
  };
  const setField = <K extends keyof FreezerItemDraft>(key: K, value: FreezerItemDraft[K]) => {
    onChange({ ...draft, [key]: value });
  };

  return (
    <View style={st.freezerForm}>
      <FreezerFoodNameField inputRef={nameInput} draft={draft} saving={saving} onChange={onChange} />
      {error?.field === "name" ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{error.error}</Text> : null}

      <LabeledField label="Stored in">
        <FreezerStoragePicker units={storageUnits} draft={draft} disabled={saving} onChange={onChange} />
      </LabeledField>

      <View style={st.freezerFieldRow}>
        <View style={st.freezerQuantityField}>
          <LabeledField label="Quantity">
            <TextInput
              ref={quantityInput}
              editable={!saving}
              accessibilityLabel="Quantity"
              value={draft.quantity}
              onChangeText={(value) => setField("quantity", value)}
              placeholder="1"
              placeholderTextColor="#7A8B80"
              keyboardType="decimal-pad"
              style={st.freezerInput}
            />
          </LabeledField>
        </View>
        <View style={st.freezerUnitField}>
          <LabeledField label="Unit">
            <TextInput
              editable={!saving}
              accessibilityLabel="Unit"
              value={draft.unit}
              onChangeText={(value) => setField("unit", value)}
              placeholder="bags, g, pcs"
              placeholderTextColor="#7A8B80"
              maxLength={30}
              style={st.freezerInput}
            />
          </LabeledField>
        </View>
      </View>

      {error?.field === "quantity" ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{error.error}</Text> : null}

      <LabeledField label="Best before · optional">
        <BestBeforePicker disabled={saving} value={draft.expiresOn} onChange={(value) => setField("expiresOn", value)} />
      </LabeledField>

      <LabeledField label="Note · optional">
        <TextInput
          editable={!saving}
          accessibilityLabel="Food note"
          value={draft.note}
          onChangeText={(value) => setField("note", value)}
          placeholder="e.g. Top drawer"
          placeholderTextColor="#7A8B80"
          maxLength={300}
          multiline
          style={[st.freezerInput, st.freezerNoteInput]}
        />
      </LabeledField>

      {error && !error.field ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{error.error}</Text> : null}
      {message && !error ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{message}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: saving }}
        disabled={saving}
        onPress={submit}
        style={({ pressed }) => [
          st.freezerPrimaryButton,
          pressed && st.freezerButtonPressed,
          saving && st.freezerButtonDisabled,
        ]}
      >
        <Text style={st.freezerPrimaryButtonText}>
          {saving ? "Saving…" : editing ? "Save changes" : "Add to My Freezer"}
        </Text>
      </Pressable>
    </View>
  );
}

function LabeledField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={st.freezerField}>
      <Text style={st.freezerFieldLabel}>{label}</Text>
      {children}
    </View>
  );
}
