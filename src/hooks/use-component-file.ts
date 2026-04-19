import type { CodeFile } from "framer-plugin";
import { useEffect, useState } from "react";
import { subscribeToComponentFile } from "../lib/components";

export function useComponentFile(): CodeFile | null {
  const [file, setFile] = useState<CodeFile | null>(null);

  useEffect(() => subscribeToComponentFile(setFile), []);

  return file;
}
