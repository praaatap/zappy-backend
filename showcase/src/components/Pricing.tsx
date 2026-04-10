import { motion } from 'framer-motion';
import { Check, Star } from 'lucide-react';

const plans = [
  {
    name: 'Free',
    price: '$0',
    desc: 'Perfect for getting started',
    features: [
      '1,000 runs/month',
      '10 workflows',
      '10 actions per workflow',
      '5 min polling interval',
      '7 days retention',
      'Community support',
      'Basic AI features'
    ],
    color: 'from-gray-500 to-gray-600',
    cta: 'Get Started'
  },
  {
    name: 'Pro',
    price: '$29',
    desc: 'For power users and teams',
    features: [
      '50,000 runs/month',
      '100 workflows',
      '50 actions per workflow',
      '1 min polling interval',
      '30 days retention',
      'Priority support',
      'All AI features',
      'Team workspaces',
      'Custom integrations'
    ],
    color: 'from-[var(--gradient-start)] to-[var(--gradient-end)]',
    cta: 'Start Free Trial',
    popular: true
  },
  {
    name: 'Enterprise',
    price: '$199',
    desc: 'For large scale automation',
    features: [
      '1,000,000 runs/month',
      'Unlimited workflows',
      'Unlimited actions',
      '15 sec polling interval',
      '365 days retention',
      'Dedicated support',
      'AI priority access',
      'SSO & SAML',
      'Custom SLA',
      'Audit logs'
    ],
    color: 'from-green-500 to-emerald-500',
    cta: 'Contact Sales'
  }
];

export function Pricing() {
  return (
    <section id="pricing" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">Simple Pricing</span>
          <h2 className="section-title">Choose Your Plan</h2>
          <p className="section-subtitle">
            Scale from personal projects to enterprise automation
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {plans.map((plan, idx) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              whileHover={{ scale: 1.05 }}
              className={`relative p-8 rounded-2xl bg-[hsl(var(--card))] border-2 ${
                plan.popular
                  ? 'border-[var(--gradient-start)] shadow-2xl'
                  : 'border-[hsl(var(--border))]'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="badge flex items-center gap-2">
                    <Star className="w-4 h-4" />
                    Most Popular
                  </span>
                </div>
              )}

              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                <p className="text-[hsl(var(--muted-foreground))] text-sm mb-4">{plan.desc}</p>
                <div className="mb-6">
                  <span className="text-5xl font-extrabold">{plan.price}</span>
                  <span className="text-[hsl(var(--muted-foreground))]">/month</span>
                </div>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <motion.button
                className={`w-full py-4 rounded-lg font-bold transition-all duration-300 ${
                  plan.popular
                    ? `bg-gradient-to-r ${plan.color} text-white hover:shadow-lg`
                    : 'bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))]'
                }`}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {plan.cta}
              </motion.button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
