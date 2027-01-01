import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

// The publishable backend address is public by design, but the .env file is
// gitignored, so deploy builds could otherwise ship without it and crash with
// "supabaseUrl is required." These literals are the fallback for that case.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname), "");
  const define = {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
      env.VITE_SUPABASE_URL || "https://bqtyenlcdefllyiodfoo.supabase.co"
    ),
    "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(
      env.VITE_SUPABASE_PROJECT_ID || "bqtyenlcdefllyiodfoo"
    ),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
      env.VITE_SUPABASE_PUBLISHABLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJxdHllbmxjZGVmbGx5aW9kZm9vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5NzI5OTgsImV4cCI6MjA4ODU0ODk5OH0.mz3WhdNnycLksfCLJjRr6I7tJ1DJjdxY8338II2IzF4"
    ),
  };

  return {
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
    },
    plugins: [react(), mcpPlugin(), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define,
  };
});
