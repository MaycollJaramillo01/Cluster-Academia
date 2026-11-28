import { createOrder, createProduct } from '@/lib/crm/actions';
import { formatDate, money } from '@/lib/crm/format';
import { listContacts, listOrders, listProducts, paidOrdersTotal } from '@/lib/crm/queries';
import { paymentReady } from '@/lib/valux/stripe';
import { Empty, Field, PageTitle, Table, btn, fieldClass } from '@/components/dashboard/ui';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import Link from 'next/link';

export default async function StorePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string; pagina?: string }> }) {
  const query = await searchParams;
  const requested = Number(query.pagina || '1');
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 1000000 ? requested : 1;
  const [products, rows, contacts, paid] = await Promise.all([listProducts(), listOrders(page), listContacts({}), paidOrdersTotal()]);
  const orders = rows.slice(0, 100);
  const notices: Record<string, string> = {
    pasarela: 'El pedido quedó pendiente. El cobro se abre cuando se carguen las claves de PayPal o Stripe.',
    datos: 'El pedido quedó pendiente. Para cobrar hace falta un contacto con correo.',
    pago: 'La pasarela no completó el cobro. El pedido sigue pendiente.',
  };

  return (
    <div className="space-y-8">
      <PageTitle title="Catálogo" action={<p className="font-display text-4xl">{money(paid)}</p>} />
      {query.ok ? <p className="border border-brand/40 bg-white px-4 py-3 text-sm">El pago quedó registrado.</p> : null}
      {query.error ? <p className="border border-black/10 bg-white px-4 py-3 text-sm">{notices[query.error] || 'No se pudo registrar.'}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <form action={createProduct} className="space-y-3 border border-black/10 bg-white p-4">
          <Field label="Producto">
            <input className={fieldClass} name="name" required />
          </Field>
          <Field label="Precio USD">
            <input className={fieldClass} name="price" type="number" min="0" step="0.01" required />
          </Field>
          <button className={btn} type="submit">Agregar producto</button>
        </form>
        {products.length === 0 ? <Empty title="Sin productos" /> : (
          <Table head={['Producto', 'Precio', 'Estado']}>
            {products.map((product) => (
              <tr key={product.id} className="border-b border-black/5 last:border-0">
                <td className="px-4 py-3 font-medium">{product.name}</td>
                <td className="px-4 py-3">{money(product.price_cents)}</td>
                <td className="px-4 py-3 capitalize">{product.status}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      <div id="pedidos" className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <form action={createOrder} className="space-y-3 border border-black/10 bg-white p-4">
          <h2 className="font-display text-3xl tracking-wide">Pedido</h2>
          <Field label="Producto">
            <select className={fieldClass} name="product_id" required>
              {products.map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Contacto">
            <select className={fieldClass} name="contact_id">
              <option value="">Sin contacto</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>{contact.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Monto, si cambia">
            <input className={fieldClass} name="amount" type="number" min="0" step="0.01" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input name="received" type="checkbox" />
            El pago ya se recibió
          </label>
          <p className="text-xs leading-relaxed text-black/50">
            {paymentReady()
              ? 'Si el pago no se recibió, se abre PayPal o Stripe.'
              : 'Sin claves de PayPal o Stripe, un pedido sin cobro previo queda pendiente.'}
          </p>
          <button className={btn} type="submit" disabled={products.length === 0}>Registrar pedido</button>
        </form>
        <VStack gap={3}>
        {orders.length === 0 ? <Empty title="Sin pedidos" /> : (
          <Table head={['Producto', 'Contacto', 'Monto', 'Estado', 'Fecha']}>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-black/5 last:border-0">
                <td className="px-4 py-3">{order.product_name || '—'}</td>
                <td className="px-4 py-3">{order.contact_name || '—'}</td>
                <td className="px-4 py-3">{money(order.amount_cents)}</td>
                <td className="px-4 py-3 capitalize">{order.status}</td>
                <td className="px-4 py-3 text-black/50">{formatDate(order.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
        <HStack gap={3} wrap="wrap" aria-label="Páginas de pedidos">
          {page > 1 ? <Link className={btn} href={`/dashboard/tienda?pagina=${page - 1}#pedidos`}>Anterior</Link> : null}
          <p>Página {page}</p>
          {rows.length > 100 ? <Link className={btn} href={`/dashboard/tienda?pagina=${page + 1}#pedidos`}>Siguiente</Link> : null}
        </HStack>
        </VStack>
      </div>
    </div>
  );
}
