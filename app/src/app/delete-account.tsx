import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { FormScrollView } from "@/components/ui/form-scroll-view";
import { ScreenHeader } from "@/components/ui/screen-header";
import { PasswordInput } from "@/components/ui/password-input";
import { Space } from "@/constants/theme";
import { deleteAccount } from "@/lib/account";
import { track } from "@/lib/analytics";
import { useAuth } from "@/providers/auth-context";

const CONSEQUENCES = ["everything", "results", "irreversible"] as const;

/** Deletes the viewer's account. Opened from Settings. */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const goBack = () => {
    if (!isDeleting) {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/settings");
      }
    }
  };

  const handleDelete = async () => {
    if (!user?.email) {
      return;
    }

    setErrorMessage(null);
    setIsDeleting(true);

    const outcome = await deleteAccount(user.id, user.email, password);

    setIsDeleting(false);

    if (outcome !== "deleted") {
      setErrorMessage(t(`settings.deleteAccount.errors.${outcome}`));
      return;
    }

    track("account_deleted");

    if (router.canDismiss()) {
      router.dismissAll();
    }

    router.replace("/");
    Alert.alert(
      t("settings.deleteAccount.deletedTitle"),
      t("settings.deleteAccount.deletedMessage"),
    );
  };

  const confirmDelete = () => {
    if (!password) {
      setErrorMessage(t("auth.errors.password"));
      return;
    }

    Alert.alert(t("settings.deleteAccount.confirmTitle"), t("common.cannotBeUndone"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => void handleDelete() },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title={t("settings.deleteAccount.title")} onBack={goBack} />

      {user ? (
        <FormScrollView contentContainerStyle={styles.content}>
          <View style={styles.consequences}>
            {CONSEQUENCES.map((key) => (
              <ThemedText key={key} type="body">
                {t(`settings.deleteAccount.${key}`)}
              </ThemedText>
            ))}
          </View>

          <View style={styles.field}>
            <ThemedText type="bodySmall">{t("settings.deleteAccount.passwordLabel")}</ThemedText>
            <PasswordInput
              accessibilityLabel={t("auth.password")}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setErrorMessage(null);
              }}
              placeholder={t("settings.deleteAccount.passwordPlaceholder")}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={confirmDelete}
              editable={!isDeleting}
            />
          </View>

          {errorMessage && (
            <ThemedText
              type="bodySmall"
              lightColor="#C62828"
              darkColor="#FF8A80"
              accessibilityRole="alert"
            >
              {errorMessage}
            </ThemedText>
          )}

          <Button
            label={t("settings.deleteAccount.submit")}
            variant="danger"
            isBusy={isDeleting}
            onPress={confirmDelete}
          />
        </FormScrollView>
      ) : (
        <View style={styles.content}>
          <Button label={t("common.signIn")} onPress={() => router.replace("/auth/sign-in")} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    gap: Space[6],
    paddingHorizontal: Space[4],
    paddingTop: Space[4],
    paddingBottom: Space[8],
  },

  consequences: {
    gap: Space[3],
  },

  field: {
    gap: Space[2],
  },
});
