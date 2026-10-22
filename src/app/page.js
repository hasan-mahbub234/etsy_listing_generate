import ListingTool from "@/components/ListingTool";
import settings from "../../config/settings.js";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ListingTool />
      <footer className="mt-auto px-4 pb-8 pt-4 text-center text-xs text-lm-faint">
        {settings.brand.footer}
      </footer>
    </div>
  );
}
