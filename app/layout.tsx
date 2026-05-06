import { Metadata } from 'next';
import { Inter, Outfit } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'Pizzaria Paulistano | O Sabor da Tradição',
  description: 'A melhor pizza da região, feita com massa de fermentação lenta e ingredientes selecionados.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} ${outfit.variable} font-sans antialiased text-zinc-900 bg-white`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
