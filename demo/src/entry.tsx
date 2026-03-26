import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Router } from "bun-fs-router";

const elem = document.getElementById("root")!;
const root: ReturnType<typeof createRoot> = import.meta.hot.data.root ??= createRoot(elem);

root.render(<StrictMode><Router /></StrictMode>);
