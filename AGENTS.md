<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Buttons

Never write a bare `<button>`. Every button is built on `components/ui/Pressable.tsx` (cursor, press feedback, focus ring, disabled state live there):
- ordinary buttons: `Button` / `ButtonLink` from `components/ui/button.tsx` (`variant`, `size`, `pill`);
- a look of its own (the landing's `CtaButton`, the hub panel's `PanelRow` / `PanelButton`, tiles, chips): a named component that renders `Pressable`, reused wherever that look appears, never copied.
