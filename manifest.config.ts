import { defineManifest } from "@crxjs/vite-plugin";
export default defineManifest({
  manifest_version: 3,
  name: "Autómata",
  version: "1.4.0",
  description:
    "Elegí tus cursos y dejá al autómata revisando cupos de fondo. Te avisa o intenta matricularte cuando se libera uno.",
  web_accessible_resources: [
    {
      resources: ["sounds/aviso.wav"],
      matches: ["https://tec-appsext.itcr.ac.cr/*"],
    },
  ],
  permissions: ["storage", "notifications", "sidePanel"],
  host_permissions: ["https://tec-appsext.itcr.ac.cr/*"],
  icons: { 128: "icons/automata.png" },
  action: {
    default_title: "Autómata",
  },
  side_panel: { default_path: "index.html" },
  background: {
    service_worker: "src/background/service-worker.ts",
    type: "module",
  },
  content_scripts: [
    {
      matches: ["https://tec-appsext.itcr.ac.cr/Matricula/frmMatricula.aspx*"],
      js: ["src/content/index.ts"],
      run_at: "document_idle",
    },
  ],
});
