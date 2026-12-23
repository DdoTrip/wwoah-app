import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** How often an "offline" report is checked again while the app is open. */
const OFFLINE_RECHECK_MS = 5_000;

/**
 * Device connectivity as the UI needs it.
 *
 * "unknown" until the OS reports a usable state; callers then fall back to
 * inferring connectivity from failed requests (see lib/network.ts).
 */
export type Connectivity = "online" | "offline" | "unknown";

function toConnectivity({ isConnected, isInternetReachable }: NetworkState): Connectivity {
  if (isConnected === undefined) {
    return "unknown";
  }

  return isConnected && isInternetReachable !== false ? "online" : "offline";
}

/**
 * Follows the device network state and its changes.
 *
 * Only change events may report "offline". The one-off initial read is
 * trusted only when it says "online": on iOS it reports "offline" when it
 * times out, and it may resolve after a newer change event.
 *
 * "offline" is not final either: Android can report it while the app is in
 * the background and never announce the return. It is checked again on
 * coming back and every few seconds until the device is online.
 */
export function useConnectivity(): Connectivity {
  const [connectivity, setConnectivity] = useState<Connectivity>("unknown");

  useEffect(() => {
    let isActive = true;
    let hasChangeEvent = false;

    const subscription = addNetworkStateListener((state) => {
      hasChangeEvent = true;
      setConnectivity(toConnectivity(state));
    });

    getNetworkStateAsync().then(
      (state) => {
        if (isActive && !hasChangeEvent && toConnectivity(state) === "online") {
          setConnectivity("online");
        }
      },
      () => {
        // Keep "unknown": failed requests still reveal an outage.
      },
    );

    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (connectivity !== "offline") {
      return;
    }

    let isActive = true;

    const recheck = () => {
      if (AppState.currentState !== "active") {
        return;
      }

      getNetworkStateAsync().then(
        (state) => {
          if (isActive && toConnectivity(state) === "online") {
            setConnectivity("online");
          }
        },
        () => {
          // Still "offline"; the next check tries again.
        },
      );
    };

    const timer = setInterval(recheck, OFFLINE_RECHECK_MS);
    const subscription = AppState.addEventListener("change", recheck);

    return () => {
      isActive = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [connectivity]);

  return connectivity;
}
