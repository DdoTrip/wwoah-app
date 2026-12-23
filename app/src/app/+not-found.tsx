import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ListMessage } from "@/components/look-grid";

/** An old or mistyped link: without this screen Expo Router shows its own debugging page. */
export default function NotFoundScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <ListMessage
        icon="search-outline"
        title={t("common.notFound.title")}
        message={t("common.notFound.message")}
        actionLabel={t("common.notFound.action")}
        onAction={() => router.replace("/")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
  },
});
