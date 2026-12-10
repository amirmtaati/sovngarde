import type { ComponentPropsWithRef } from "react";

type GlassButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "quiet";
};

export function GlassButton({
  className,
  variant = "primary",
  type = "button",
  ...props
}: GlassButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={className ? `glass-button ${className}` : "glass-button"}
      data-variant={variant}
    />
  );
}
