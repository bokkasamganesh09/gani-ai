import { motion } from "framer-motion";
import { Sparkles, Zap, User as UserIcon, Layers, Briefcase, ShieldCheck, History } from "lucide-react";

const features = [
  { icon: Sparkles, text: "Smarter Understanding", subtitle: "Better context awareness & accurate reasoning" },
  { icon: Zap, text: "Faster Performance", subtitle: "Real-time interaction & smooth multitasking" },
  { icon: UserIcon, text: "Personalization", subtitle: "Learns preferences & adapts tone/style" },
  { icon: Layers, text: "Multimodal Capabilities", subtitle: "Understands text, images, and visual content" },
  { icon: Briefcase, text: "Advanced Productivity", subtitle: "Generates reports, code, resumes & ideas" },
  { icon: ShieldCheck, text: "Improved Safety", subtitle: "Better filtering & trustworthy responses" },
];

const useCases = [
  { role: "Students", desc: "Study help, notes, explanations" },
  { role: "Developers", desc: "Code generation, debugging, project ideas" },
  { role: "Professionals", desc: "Emails, reports, presentations" },
  { role: "Creators", desc: "Content writing, design ideas, storytelling" },
];

interface WelcomeScreenProps {
  onSuggestionClick: (text: string) => void;
}

export function WelcomeScreen({ onSuggestionClick }: WelcomeScreenProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 max-w-4xl mx-auto w-full overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="flex flex-col items-center gap-3 mb-8 text-center"
      >
        <span className="text-4xl text-primary mb-2">✦</span>
        <h1 className="font-serif text-4xl md:text-5xl font-medium text-foreground tracking-tight">
          Gani-AI
        </h1>
        <p className="text-xl md:text-2xl text-muted-foreground font-serif italic mt-2">
          "Smarter. Faster. More Human."
        </p>
      </motion.div>

      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold tracking-wide text-foreground px-1">Key Features</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
            {features.map((f, i) => (
              <motion.button
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05, duration: 0.3 }}
                onClick={() => onSuggestionClick(`Tell me more about the ${f.text} feature of Gani-AI`)}
                className="flex items-start gap-3 px-4 py-3 rounded-xl border border-border/70 bg-card/50 hover:bg-card hover:border-border transition-all text-left group"
              >
                <f.icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm text-foreground font-medium">{f.text}</span>
                  <span className="text-xs text-muted-foreground mt-0.5 leading-tight">{f.subtitle}</span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold tracking-wide text-foreground px-1">Who is it for?</h2>
          <div className="grid grid-cols-1 gap-3">
            {useCases.map((u, i) => (
              <motion.button
                key={i}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.05, duration: 0.3 }}
                onClick={() => onSuggestionClick(`Show me how Gani-AI helps ${u.role}: ${u.desc}`)}
                className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-border/70 bg-card/50 hover:bg-card hover:border-border transition-all text-left"
              >
                <span className="text-sm font-medium text-foreground">{u.role}</span>
                <span className="text-xs text-muted-foreground text-right">{u.desc}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <motion.button
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65, duration: 0.3 }}
        onClick={() => onSuggestionClick("Analyze my previous conversations and saved context. Identify useful patterns, unfinished work, and recommendations for what I should focus on next.")}
        className="w-full max-w-2xl flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors text-left"
      >
        <History className="w-4 h-4 text-primary shrink-0" />
        <div>
          <span className="text-sm text-foreground font-medium">Analyze my previous work</span>
          <span className="block text-xs text-muted-foreground mt-0.5">Find patterns and continue from earlier chats</span>
        </div>
      </motion.button>
      
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8, duration: 0.5 }}
        className="text-muted-foreground text-sm text-center"
      >
        Your AI Assistant, Upgraded. Let's start thinking better.
      </motion.p>
    </div>
  );
}
