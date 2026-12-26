import React from "react";
import { Pressable, Text, View } from "react-native";
import {
  SHOPPING_FREQUENCY_LABELS,
  type ProfilePreferences,
  type ShoppingFrequency,
} from "../../services/profilePreferences";
import { st } from "../../screens/nativeAppStyles";

const INTEREST_OPTIONS = [
  "Produce",
  "Meat & Seafood",
  "Dairy & Eggs",
  "Bakery",
  "Snacks",
  "Beverages",
  "Household",
];

const FREQUENCY_OPTIONS: [ShoppingFrequency | null, string][] = [
  ...Object.entries(SHOPPING_FREQUENCY_LABELS) as [ShoppingFrequency, string][],
  [null, "Prefer not to answer"],
];

type PersonalizationPanelProps = {
  editing?: boolean;
  initialPreferences: ProfilePreferences;
  onDraftChange?: (preferences: ProfilePreferences) => void;
  storeOptions: string[];
  saving: boolean;
  onSave: (preferences: ProfilePreferences) => void;
  error: string | null;
  onSkip: () => void;
};

export function PersonalizationPanel({
  editing = false,
  initialPreferences,
  onDraftChange,
  storeOptions,
  saving,
  onSave,
  error,
  onSkip,
}: PersonalizationPanelProps) {
  const [draft, setDraft] = React.useState(initialPreferences);
  const { interestedCategories: interests, shoppingFrequency: frequency, favoriteStores } = draft;
  const update = (patch: Partial<ProfilePreferences>) => {
    const next = { ...draft, ...patch, completed: false };
    setDraft(next);
    onDraftChange?.(next);
  };
  const toggle = (values: string[], value: string) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

  return (
    <View style={st.personalizationPage}>
      {!editing ? <View style={st.authIntro}>
        <Text style={st.authTitle}>Make PocketCart more useful</Text>
        <Text style={st.authDescription}>
          Choose what to see first in your filters. Every question is optional.
        </Text>
      </View> : null}

      <SurveyQuestion compact={editing} number="1" title="What do you usually shop for?" description="Matching categories appear first on Home.">
        <View style={st.surveyChipWrap}>
          {INTEREST_OPTIONS.map((option) => (
            <ChoiceChip
              key={option}
              disabled={saving}
              label={option}
              selected={interests.includes(option)}
              onPress={() => update({ interestedCategories: toggle(interests, option) })}
            />
          ))}
        </View>
      </SurveyQuestion>

      <SurveyQuestion compact={editing} number="2" title="How often do you buy groceries?" description="Optional. This helps us understand shopping habits.">
        <View style={st.surveyOptionStack}>
          {FREQUENCY_OPTIONS.map(([value, label]) => (
            <Pressable
              key={value ?? "none"}
              disabled={saving}
              accessibilityRole="radio"
              accessibilityState={{ checked: frequency === value }}
              onPress={() => update({ shoppingFrequency: value })}
              style={[st.surveyRadioRow, frequency === value && st.surveyRadioRowSelected]}
            >
              <View style={[st.surveyRadio, frequency === value && st.surveyRadioSelected]}>
                {frequency === value ? <View style={st.surveyRadioDot} /> : null}
              </View>
              <Text style={st.surveyRadioLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </SurveyQuestion>

      <SurveyQuestion compact={editing} number="3" title="Which stores do you visit most?" description="These brands appear first in store filters. Favorite branches and alerts stay separate.">
        <View style={st.surveyChipWrap}>
          {[...new Set([...storeOptions, ...favoriteStores])].map((option) => (
            <ChoiceChip
              key={option}
              disabled={saving}
              label={option}
              selected={favoriteStores.includes(option)}
              onPress={() => update({ favoriteStores: toggle(favoriteStores, option) })}
            />
          ))}
        </View>
      </SurveyQuestion>

      <View style={st.personalizationActions}>
        {error ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => onSave({ ...draft, completed: true })}
          style={[st.settingsButton, st.settingsButtonPrimary]}
          disabled={saving}
        >
          <Text style={st.settingsButtonPrimaryText}>{saving ? "Saving..." : "Save Preferences"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onSkip} style={st.personalizationSkipButton} disabled={saving}>
          <Text style={st.authTextButtonLabel}>{editing ? "Cancel" : "Skip for now"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SurveyQuestion({
  compact,
  number,
  title,
  description,
  children,
}: {
  compact?: boolean;
  number: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={compact ? { gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#dce8df" } : st.surveyCard}>
      <View style={st.surveyQuestionHeader}>
        {!compact ? <View style={st.surveyNumber}><Text style={st.surveyNumberText}>{number}</Text></View> : null}
        <View style={st.settingsRowCopy}>
          <Text style={st.surveyTitle}>{title}</Text>
          {description ? <Text style={st.settingsHelp}>{description}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function ChoiceChip({ label, selected, disabled, onPress }: { label: string; disabled: boolean; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[st.surveyChip, selected && st.surveyChipSelected]}
    >
      <Text style={[st.surveyChipText, selected && st.surveyChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}
