import React from "react";
import { ExternalLink, Monitor, RefreshCw, Smartphone } from "lucide-react";
import { Card, IconButton, buttonClass } from "@/Components/Admin/ui";
import { PREVIEW_MESSAGE, PREVIEW_QUERY_PARAM, PREVIEW_READY_MESSAGE, type SiteDesign } from "@/Theme/siteDesign";

type Props = { design: SiteDesign };

const PREVIEW_SRC = `/?${PREVIEW_QUERY_PARAM}=1`;

export default function LivePreview({ design }: Props) {
  const frame = React.useRef<HTMLIFrameElement | null>(null);
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const latest = React.useRef(design);
  latest.current = design;

  const post = React.useCallback((payload: SiteDesign) => {
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_MESSAGE, design: payload }, window.location.origin);
  }, []);

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if ((event.data as { type?: string })?.type !== PREVIEW_READY_MESSAGE) return;
      setReady(true);
      post(latest.current);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [post]);

  React.useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => post(design), 60);
    return () => window.clearTimeout(timer);
  }, [design, ready, post]);

  return (
    <Card
      title="Live preview"
      description="Updates as you edit. Click around to see other pages."
      padding="sm"
      actions={
        <>
          <div className="inline-flex rounded-xl border border-admin-line-strong p-0.5">
            <DeviceButton active={device === "desktop"} onClick={() => setDevice("desktop")} label="Desktop"><Monitor className="h-4 w-4" /></DeviceButton>
            <DeviceButton active={device === "mobile"} onClick={() => setDevice("mobile")} label="Mobile"><Smartphone className="h-4 w-4" /></DeviceButton>
          </div>
          <IconButton label="Reload preview" onClick={() => { setReady(false); setReloadKey((key) => key + 1); }}>
            <RefreshCw className="h-4 w-4" />
          </IconButton>
          <a href="/" target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
            <ExternalLink className="h-4 w-4" /> Open site
          </a>
        </>
      }
    >
      <div className="flex justify-center overflow-hidden rounded-xl bg-admin-sunken">
        <iframe
          key={reloadKey}
          ref={frame}
          src={PREVIEW_SRC}
          title="Storefront preview"
          className={`h-[70vh] min-h-[560px] rounded-xl border border-admin-line bg-white transition-all duration-300 ${device === "mobile" ? "w-[390px] max-w-full" : "w-full"}`}
        />
      </div>
    </Card>
  );
}

function DeviceButton({ active, label, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      {...props}
      className={`inline-flex h-9 w-10 items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-admin-gold ${active ? "bg-admin-ink text-white" : "text-admin-body hover:bg-admin-sunken"}`}
    >
      {children}
    </button>
  );
}
