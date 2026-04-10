import { motion } from 'framer-motion';
import { Globe, MessageCircle, Mail } from 'lucide-react';

export function Footer() {
  const links = {
    Product: ['Features', 'Pricing', 'API Docs', 'Changelog'],
    Resources: ['Documentation', 'Tutorials', 'Blog', 'Community'],
    Company: ['About', 'Careers', 'Contact', 'Partners'],
    Legal: ['Privacy', 'Terms', 'License', 'Security']
  };

  return (
    <footer className="bg-[hsl(var(--secondary))] border-t border-[hsl(var(--border))] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-5 gap-8 mb-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <div className="w-10 h-10 gradient-bg rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xl">⚡</span>
              </div>
              <span className="text-2xl font-bold gradient-text">Zappy</span>
            </div>
            <p className="text-[hsl(var(--muted-foreground))] mb-4">
              AI-powered workflow automation platform. Build, automate, and optimize with intelligence.
            </p>
            <div className="flex space-x-4">
              {[
                { icon: Globe, href: 'https://github.com', label: 'GitHub' },
                { icon: MessageCircle, href: 'https://twitter.com', label: 'Twitter' },
                { icon: MessageCircle, href: 'https://discord.com', label: 'Discord' },
                { icon: Mail, href: 'mailto:hello@zappy.dev', label: 'Email' }
              ].map((social) => (
                <motion.a
                  key={social.label}
                  href={social.href}
                  className="p-2 rounded-lg bg-[hsl(var(--card))] hover:bg-[hsl(var(--muted))]"
                  whileHover={{ scale: 1.2 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <social.icon className="w-5 h-5" />
                </motion.a>
              ))}
            </div>
          </div>

          {/* Links */}
          {Object.entries(links).map(([title, items]) => (
            <div key={title}>
              <h4 className="font-bold mb-4">{title}</h4>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item}>
                    <a
                      href="#"
                      className="text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                    >
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-[hsl(var(--border))] text-center text-[hsl(var(--muted-foreground))]">
          <p>© {new Date().getFullYear()} Zappy. Open-source workflow automation platform.</p>
        </div>
      </div>
    </footer>
  );
}
