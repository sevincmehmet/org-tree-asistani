import { useCallback, useState } from "react";

const ANAHTAR = "sagPanel";

function oku(): boolean {
  try {
    return localStorage.getItem(ANAHTAR) !== "kapali";
  } catch {
    return true;
  }
}

export function useSagPanel() {
  const [acik, setAcik] = useState(oku);

  const degistir = useCallback((yeni: boolean) => {
    setAcik(yeni);
    try {
      localStorage.setItem(ANAHTAR, yeni ? "acik" : "kapali");
    } catch {
      /* depolama kapalı olabilir */
    }
  }, []);

  return { acik, degistir };
}
