/**
 * Shimmer.tsx - Lightweight dark loading placeholders for initial data loads.
 *
 * Uses React Native Animated only so the Expo app does not need another native
 * dependency for this visual polish layer.
 */

import React, { useEffect, useRef } from "react";
import {
  Animated,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

export type ShimmerPulse = Animated.Value;

type ShimmerProps = {
  width?: ViewStyle["width"];
  height: number;
  radius?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
  pulse?: ShimmerPulse;
};

const useInternalPulse = (): ShimmerPulse => {
  const pulse = useRef(new Animated.Value(0.22)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.58,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.22,
          duration: 850,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [pulse]);

  return pulse;
};

export const useShimmerPulse = (): ShimmerPulse => useInternalPulse();

const ShimmerBase: React.FC<ShimmerProps & { pulse: ShimmerPulse }> = ({
  width = "100%",
  height,
  radius = 8,
  className,
  style,
  pulse,
}) => {
  return (
    <View
      pointerEvents="none"
      className={className}
      style={[
        styles.container,
        {
          width,
          height,
          borderRadius: radius,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.highlight,
          {
            borderRadius: radius,
            opacity: pulse,
          },
        ]}
      />
    </View>
  );
};

const ShimmerWithInternalPulse: React.FC<Omit<ShimmerProps, "pulse">> = (
  props,
) => {
  const pulse = useInternalPulse();

  return <ShimmerBase {...props} pulse={pulse} />;
};

const Shimmer: React.FC<ShimmerProps> = ({ pulse, ...props }) => {
  if (pulse) {
    return <ShimmerBase {...props} pulse={pulse} />;
  }

  return <ShimmerWithInternalPulse {...props} />;
};

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    backgroundColor: "#111827",
  },
  highlight: {
    backgroundColor: "#1F2937",
  },
});

export default Shimmer;
