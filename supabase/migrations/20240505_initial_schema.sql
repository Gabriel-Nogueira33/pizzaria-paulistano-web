-- Create Products Table
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL, -- Price in cents
  category TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create Orders Table
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT, -- Can be Firebase UID or Supabase Auth ID
  customer_name TEXT NOT NULL,
  phone TEXT,
  total INTEGER NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create Order Items Table (Relational structure)
CREATE TABLE IF NOT EXISTS order_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  price_at_time INTEGER NOT NULL
);

-- Setup Row Level Security (RLS)
-- For a public menu, allow everyone to read products
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read access to products" ON products FOR SELECT USING (true);

-- Only authenticated admins should be able to modify products
-- Note: You'll need to define who is an admin, e.g., via a profiles table or specific email
-- For now, we allow authenticated users to manage products (assuming use for admin panel)
CREATE POLICY "Allow authenticated users to manage products" ON products 
  FOR ALL USING (auth.role() = 'authenticated');

-- Orders RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow users to see their own orders" ON orders 
  FOR SELECT USING (auth.uid()::text = user_id);
  
CREATE POLICY "Allow anyone to create an order" ON orders 
  FOR INSERT WITH CHECK (true);

-- Order Items RLS
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anyone to insert order items" ON order_items 
  FOR INSERT WITH CHECK (true);
