/**
 * WebMCP (navigator.modelContext) tool registration for in-browser AI agents.
 * Safely feature-detected and retried on DOMContentLoaded / load so agent harnesses
 * that inject navigator.modelContext after initial script evaluation still discover all tools.
 */

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface ModelContextAPI {
  registerTool?: (tool: ModelContextTool) => void;
}

declare global {
  interface Navigator {
    modelContext?: ModelContextAPI;
  }
}

let registered = false;

export function registerWebMCPTools(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

  const tryRegister = () => {
    if (registered) return;
    const ctx = navigator.modelContext;
    if (!ctx || typeof ctx.registerTool !== 'function') return;

    try {
      ctx.registerTool({
        name: 'get_factory_capabilities',
        description: 'Return a summary of VastraLedger Textile & Garment Factory ERP modules and routes.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => ({
          name: 'VastraLedger',
          domain: 'https://factoryhisab.store',
          modules: [
            { name: 'Home Dashboard', path: '/' },
            { name: 'Projects & Orders', path: '/projects' },
            { name: 'New Multi-Product Project', path: '/projects/new' },
            { name: 'Tasks & WhatsApp Reminders', path: '/tasks' },
            { name: 'Products, Designs & Cloth Codes', path: '/products' },
            { name: 'Cloth & Packing Store', path: '/store' },
            { name: 'Bills, Deductions & Expenses', path: '/bills' },
            { name: 'Team, Payroll & Karigar Wages', path: '/team' },
            { name: 'Reports & Profit/Loss', path: '/reports' },
            { name: 'Settings & Google Sheets Sync', path: '/settings' },
          ],
        }),
      });

      ctx.registerTool({
        name: 'get_contact_info',
        description: 'Return machine-readable contact and legal page links for VastraLedger.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => ({
          organization: 'VastraLedger',
          email: 'support@vastraledger.in',
          telephone: '+91-98110-44210',
          address: 'Plot 42, Sector 58, Okhla Industrial Phase III, New Delhi - 110020, India',
          pages: {
            about: '/about.html',
            contact: '/contact.html',
            privacy: '/privacy.html',
            terms: '/terms.html',
            llms: '/llms.txt',
            markdown: '/index.md',
          },
        }),
      });
      registered = true;
    } catch {
      // Ignore registration errors on experimental implementations
    }
  };

  tryRegister();
  if (!registered) {
    window.addEventListener('DOMContentLoaded', tryRegister, { once: true });
    window.addEventListener('load', tryRegister, { once: true });
  }
}
