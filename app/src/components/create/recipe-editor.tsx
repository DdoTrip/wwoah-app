import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, TextInput, useColorScheme, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import {
  BrandColors,
  Colors,
  ControlSize,
  FontFamily,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";
import {
  emptyProduct,
  emptyStep,
  RECIPE_LIMITS,
  type ProductDraft,
  type RecipeDraft,
  type StepDraft,
} from "@/lib/recipe-editor";

type RecipeEditorProps = {
  draft: RecipeDraft;
  onChange: (draft: RecipeDraft) => void;
  disabled: boolean;
};

/**
 * WOAH Recipe fields inside Create: time, ordered steps and optional
 * products. Validation happens on publish (buildRecipePayload); the inputs
 * only cap lengths.
 */
export function RecipeEditor({ draft, onChange, disabled }: RecipeEditorProps) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.backgroundElement, borderColor: colors.border, color: colors.text },
  ];

  const updateStep = (key: string, patch: Partial<StepDraft>) =>
    onChange({
      ...draft,
      steps: draft.steps.map((step) => (step.key === key ? { ...step, ...patch } : step)),
    });

  const removeStep = (key: string) =>
    onChange({
      ...draft,
      steps: draft.steps.filter((step) => step.key !== key),
      products: draft.products.map((product) =>
        product.stepKey === key ? { ...product, stepKey: null } : product,
      ),
    });

  const updateProduct = (key: string, patch: Partial<ProductDraft>) =>
    onChange({
      ...draft,
      products: draft.products.map((product) =>
        product.key === key ? { ...product, ...patch } : product,
      ),
    });

  const removeProduct = (key: string) =>
    onChange({ ...draft, products: draft.products.filter((product) => product.key !== key) });

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <ThemedText type="bodySmall">{t("create.recipe.time")}</ThemedText>
        <TextInput
          value={draft.minutes}
          onChangeText={(minutes) => onChange({ ...draft, minutes: minutes.replace(/\D/g, "") })}
          editable={!disabled}
          keyboardType="number-pad"
          maxLength={3}
          placeholder="15"
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={t("create.recipe.timeLabel")}
          accessibilityHint={t("create.recipe.timeHint", { max: RECIPE_LIMITS.maxMinutes })}
          style={[inputStyle, styles.minutesInput]}
        />
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall" accessibilityRole="header">
          {t("create.recipe.steps")}
        </ThemedText>

        {draft.steps.map((step, index) => (
          <View
            key={step.key}
            style={[styles.card, { borderColor: colors.border }]}
            accessibilityLabel={t("create.recipe.step", { number: index + 1 })}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {t("create.recipe.step", { number: index + 1 })}
              </Text>
              {draft.steps.length > 1 && (
                <RemoveButton
                  label={t("create.recipe.removeStep", { number: index + 1 })}
                  onPress={() => removeStep(step.key)}
                  disabled={disabled}
                  color={colors.textSecondary}
                />
              )}
            </View>
            <TextInput
              value={step.title}
              onChangeText={(title) => updateStep(step.key, { title })}
              editable={!disabled}
              maxLength={RECIPE_LIMITS.maxStepTitle}
              placeholder={t("create.recipe.stepTitlePlaceholder")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("create.recipe.stepTitleLabel", { number: index + 1 })}
              accessibilityHint={t("common.optional")}
              style={inputStyle}
            />
            <TextInput
              value={step.instruction}
              onChangeText={(instruction) => updateStep(step.key, { instruction })}
              editable={!disabled}
              multiline
              maxLength={RECIPE_LIMITS.maxInstruction}
              placeholder={t("create.recipe.instructionPlaceholder")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("create.recipe.instructionLabel", { number: index + 1 })}
              accessibilityHint={t("common.maxCharacters", { max: RECIPE_LIMITS.maxInstruction })}
              style={[inputStyle, styles.instructionInput]}
            />
          </View>
        ))}

        {draft.steps.length < RECIPE_LIMITS.maxSteps && (
          <Button
            label={t("create.recipe.addStep")}
            variant="outline"
            onPress={() => onChange({ ...draft, steps: [...draft.steps, emptyStep()] })}
            disabled={disabled}
          />
        )}
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall" accessibilityRole="header">
          {t("create.recipe.products")}
        </ThemedText>

        {draft.products.map((product, index) => (
          <View
            key={product.key}
            style={[styles.card, { borderColor: colors.border }]}
            accessibilityLabel={t("create.recipe.product", { number: index + 1 })}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {t("create.recipe.product", { number: index + 1 })}
              </Text>
              <RemoveButton
                label={t("create.recipe.removeProduct", { number: index + 1 })}
                onPress={() => removeProduct(product.key)}
                disabled={disabled}
                color={colors.textSecondary}
              />
            </View>
            <TextInput
              value={product.brand}
              onChangeText={(brand) => updateProduct(product.key, { brand })}
              editable={!disabled}
              maxLength={RECIPE_LIMITS.maxBrand}
              placeholder={t("create.recipe.brand")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("create.recipe.brandLabel", { number: index + 1 })}
              style={inputStyle}
            />
            <TextInput
              value={product.name}
              onChangeText={(name) => updateProduct(product.key, { name })}
              editable={!disabled}
              maxLength={RECIPE_LIMITS.maxProductName}
              placeholder={t("create.recipe.name")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("create.recipe.nameLabel", { number: index + 1 })}
              style={inputStyle}
            />
            <TextInput
              value={product.shade}
              onChangeText={(shade) => updateProduct(product.key, { shade })}
              editable={!disabled}
              maxLength={RECIPE_LIMITS.maxShade}
              placeholder={t("create.recipe.shade")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("create.recipe.shadeLabel", { number: index + 1 })}
              accessibilityHint={t("common.optional")}
              style={inputStyle}
            />
            <ThemedText type="bodySmall">{t("create.recipe.usedIn")}</ThemedText>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {draft.steps.map((step, stepIndex) => {
                const isSelected = product.stepKey === step.key;

                return (
                  <Pressable
                    key={step.key}
                    accessibilityRole="radio"
                    accessibilityLabel={t("create.recipe.usedInLabel", {
                      number: index + 1,
                      step: stepIndex + 1,
                    })}
                    accessibilityState={{ checked: isSelected, disabled }}
                    disabled={disabled}
                    onPress={() =>
                      updateProduct(product.key, { stepKey: isSelected ? null : step.key })
                    }
                    style={({ pressed }) => [
                      styles.chip,
                      { borderColor: colors.border },
                      isSelected && styles.chipSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipLabel,
                        { color: isSelected ? BrandColors.text.primary : colors.text },
                      ]}
                    >
                      {stepIndex + 1}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {draft.products.length < RECIPE_LIMITS.maxProducts && (
          <Button
            label={t("create.recipe.addProduct")}
            variant="outline"
            onPress={() => onChange({ ...draft, products: [...draft.products, emptyProduct()] })}
            disabled={disabled}
          />
        )}
      </View>
    </View>
  );
}

function RemoveButton({
  label,
  onPress,
  disabled,
  color,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  color: string;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={Space[2]}
      style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
    >
      <Text style={[styles.removeLabel, { color }]}>{t("common.remove")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Space[6],
  },

  field: {
    gap: Space[2],
  },

  input: {
    ...Typography.body,
    // Multiline text inputs clip ascenders with a fixed line height.
    lineHeight: undefined,
    minHeight: ControlSize.minTouchTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },

  minutesInput: {
    width: 120,
  },

  instructionInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },

  card: {
    gap: Space[2],
    padding: Space[3],
    borderWidth: 1,
    borderRadius: Radius.lg,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: ControlSize.minTouchTarget,
  },

  cardTitle: {
    fontFamily: FontFamily.meta,
    fontSize: 15,
    lineHeight: 20,
  },

  remove: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
    paddingHorizontal: Space[2],
  },

  removeLabel: {
    ...Typography.caption,
  },

  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Space[2],
  },

  chip: {
    minWidth: ControlSize.minTouchTarget,
    minHeight: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: Radius.full,
  },

  chipSelected: {
    borderColor: BrandColors.accent.primary,
    backgroundColor: BrandColors.accent.subtle,
  },

  chipLabel: {
    fontFamily: FontFamily.meta,
    fontSize: 15,
    lineHeight: 20,
  },

  pressed: {
    opacity: 0.7,
  },
});
