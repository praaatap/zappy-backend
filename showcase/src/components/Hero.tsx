import { motion } from 'framer-motion';
import { ArrowRight, Zap, Shield, Brain, Rocket } from 'lucide-react';

export function Hero() {
  const features = [
    { icon: Zap, text: '30+ Core Features', color: 'from-yellow-400 to-orange-500' },
    { icon: Shield, text: 'Enterprise Security', color: 'from-green-400 to-emerald-500' },
    { icon: Brain, text: 'AI-Powered', color: 'from-purple-400 to-pink-500' },
    { icon: Rocket, text: 'Production Ready', color: 'from-blue-400 to-cyan-500' },
  ];

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Animated Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--gradient-start)]/20 to-[var(--gradient-end)]/20 animate-gradient" />
        <motion.div
          className="absolute top-20 left-10 w-72 h-72 bg-[var(--gradient-start)]/30 rounded-full blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 8, repeat: Infinity }}
        />
        <motion.div
          className="absolute bottom-20 right-10 w-96 h-96 bg-[var(--gradient-end)]/30 rounded-full blur-3xl"
          animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 10, repeat: Infinity }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <span className="badge text-sm">
            🚀 Open-Source Zapier Alternative
          </span>
        </motion.div>

        {/* Main Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="text-5xl md:text-7xl font-extrabold mb-6"
        >
          <span className="gradient-text animate-gradient">AI-Powered</span>
          <br />
          <span className="text-[hsl(var(--foreground))]">Workflow Automation</span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.8 }}
          className="text-xl md:text-2xl text-[hsl(var(--muted-foreground))] max-w-3xl mx-auto mb-12"
        >
          Build, automate, and optimize multi-step workflows with intelligent AI assistance,
          20+ integrations, and enterprise-grade reliability.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="flex flex-col sm:flex-row gap-4 justify-center mb-16"
        >
          <motion.a
            href="#features"
            className="btn-primary flex items-center justify-center gap-2 text-lg"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Explore Features
            <ArrowRight className="w-5 h-5" />
          </motion.a>
          <motion.a
            href="#api"
            className="btn-secondary text-lg"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            View API Docs
          </motion.a>
        </motion.div>

        {/* Feature Pills */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="flex flex-wrap justify-center gap-4"
        >
          {features.map((feature, index) => (
            <motion.div
              key={feature.text}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1 + index * 0.1 }}
              whileHover={{ scale: 1.1, y: -5 }}
              className="flex items-center gap-3 px-6 py-3 rounded-full glass cursor-pointer"
            >
              <div className={`p-2 rounded-lg bg-gradient-to-r ${feature.color}`}>
                <feature.icon className="w-5 h-5 text-white" />
              </div>
              <span className="font-medium">{feature.text}</span>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Scroll Indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="w-6 h-10 border-2 border-[hsl(var(--muted-foreground))] rounded-full flex justify-center pt-2">
          <div className="w-1 h-3 bg-[hsl(var(--muted-foreground))] rounded-full" />
        </div>
      </motion.div>
    </section>
  );
}
