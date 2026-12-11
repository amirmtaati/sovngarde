import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SkyShell } from "@/components/sky/sky-shell";
import { en } from "@/copy/en";

vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  usePathname: () => "/",
}));

afterEach(cleanup);

it("starts in Frost and switches themes without replacing route content", () => {
  const { container } = render(
    <SkyShell>
      <main>{en.tagline}</main>
    </SkyShell>,
  );
  const shell = container.querySelector("[data-theme]");
  const main = screen.getByRole("main");
  const select = screen.getByRole("combobox", { name: en.themeLabel });

  expect(shell?.getAttribute("data-theme")).toBe("frost");
  for (const theme of ["ember", "verdant", "void", "frost"]) {
    fireEvent.change(select, { target: { value: theme } });
    expect(shell?.getAttribute("data-theme")).toBe(theme);
    expect(screen.getByRole("main")).toBe(main);
  }
});
