# Schémas Base de Données - E-commerce Dyson Reconditionnés

## Vue d'ensemble des relations

```
                    ┌──────────┐
                    │  User    │
                    └────┬─────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
    ┌────────┐     ┌──────────┐    ┌────────┐
    │  Cart  │     │  Order   │    │ Review │
    └───┬────┘     └────┬─────┘    └───┬────┘
        │               │              │
        │               ├──────────────┤
        │               │              │
        ▼               ▼              ▼
    ┌────────┐     ┌──────────┐   ┌─────────┐
    │ Coupon │     │ Payment  │   │ Product │
    └────────┘     └──────────┘   └────┬────┘
        ▲               │              │
        │               │              ▼
        └───────────────┴──────────► Category
                         │
                         ▼
                    ┌──────────┐     ┌──────────┐
                    │ Shipment │────►│ Tracking │
                    └──────────┘     └──────────┘
```

---

## 1. User

**Rôle :** Clients e-commerce.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| email | String | unique | |
| passwordHash | String | select:false | |
| firstName, lastName | String | | |
| phone | String | | |
| locale | String | | fr, en, de |
| addresses | [Address] | | Adresses embarquées |
| defaultShippingAddress | ObjectId | | Réf. _id adresse |
| defaultBillingAddress | ObjectId | | |
| isEmailVerified | Boolean | | |
| isActive | Boolean | | |

**Embedded Address :** label, firstName, lastName, company, street, street2, city, postalCode, state, country, phone

---

## 2. Admin

**Rôle :** Utilisateurs back-office.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| email | String | unique | |
| passwordHash | String | select:false | |
| firstName, lastName | String | | |
| role | String | | admin, super_admin |
| permissions | [String] | | products, orders, users... |
| isActive | Boolean | | |

---

## 3. Category

**Rôle :** Catégories produits (arborescence).

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| name | {fr, en, de} | text | Multilingue |
| slug | String | unique | |
| description | {fr, en, de} | | |
| parent | ObjectId → Category | | Arborescence |
| image | {url, alt} | | |
| order | Number | | Tri |
| isActive | Boolean | | |
| seo | metaTitle, metaDescription, ogImage | | Multilingue |

---

## 4. Product

**Rôle :** Produits Dyson reconditionnés.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| name | {fr, en, de} | text | Multilingue |
| slug | String | unique | |
| description, shortDescription | {fr, en, de} | | |
| category | ObjectId → Category | | |
| images | [{url, publicId, alt, order}] | | Multi images |
| characteristics | [{key, value}] | | Dynamique |
| variants | [Variant] | | Variantes (SKU, prix, stock) |
| price, compareAtPrice | Number | | Prix base |
| stock | Number | | Si pas de variantes |
| sku, barcode | String | | |
| status | String | | draft, active, archived |
| isRefurbished | Boolean | | |
| warrantyMonths | Number | | |
| seo | metaTitle, metaDescription, canonicalUrl, ogImage | | Multilingue |

**Variant :** sku, name, attributes (Map), price, compareAtPrice, stock, images, barcode

**Virtuals :** totalStock (somme variantes ou stock), inStock

**Méthodes :** decrementStock(qty, variantId?), incrementStock(qty, variantId?)

---

## 5. Order

**Rôle :** Commandes clients.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| orderNumber | String | unique | ex: DY-2024-000001 |
| user | ObjectId → User | | null si guest |
| guestEmail, guestFirstName, guestLastName | String | | Checkout invité |
| items | [OrderItem] | | Lignes commande |
| subtotal, shippingCost, tax, discount, total | Number | | |
| currency | String | | CHF |
| coupon | ObjectId → Coupon | | |
| couponCode | String | | Snapshot |
| status | String | | Voir statuts ci-dessous |
| shippingAddress | OrderAddress | | Snapshot |
| billingAddress | OrderAddress | | |
| notes, adminNotes | String | | |

**OrderItem :** product, variant, sku, name, quantity, unitPrice, totalPrice, imageUrl

---

## 6. Payment

**Rôle :** Paiements liés aux commandes.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| order | ObjectId → Order | | |
| provider | String | | stripe, coinbase, twint |
| providerPaymentId | String | | ID externe |
| status | String | | pending, completed, failed, refunded |
| amount, currency | Number, String | | |
| metadata | Mixed | | Données provider |
| paidAt, refundedAt | Date | | |

---

## 7. Cart

**Rôle :** Paniers (user ou guest via sessionId).

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| user | ObjectId → User | sparse | null si guest |
| sessionId | String | sparse | Pour guests |
| items | [CartItem] | | |
| coupon | ObjectId → Coupon | | |
| expiresAt | Date | TTL | Suppression auto |

**CartItem :** product, variant, quantity

---

## 8. Review

**Rôle :** Avis clients sur les produits.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| user | ObjectId → User | | |
| product | ObjectId → Product | | |
| order | ObjectId → Order | | Commande liée (optionnel) |
| rating | Number 1-5 | | |
| title, comment | {fr, en, de} | | Multilingue |
| isVerifiedPurchase | Boolean | | |
| status | String | | pending, approved, rejected |
| publishedAt | Date | | |

**Index unique :** (user, product) — 1 avis par utilisateur et par produit

---

## 9. Coupon

**Rôle :** Codes promo / réductions.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| code | String | unique | |
| type | String | | percentage, fixed |
| value | Number | | |
| minOrderAmount | Number | | |
| maxDiscountAmount | Number | | |
| maxUses | Number | | null = illimité |
| usedCount | Number | | |
| maxUsesPerUser | Number | | |
| validFrom, validTo | Date | | |
| applicableProducts | [ObjectId] | | Vide = tous |
| applicableCategories | [ObjectId] | | |
| isActive | Boolean | | |

---

## 10. Shipment

**Rôle :** Expéditions par commande.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| order | ObjectId → Order | | |
| carrier, carrierService | String | | |
| trackingNumber | String | | |
| status | String | | pending, label_created, in_transit, out_for_delivery, delivered, exception |
| shippedAt, estimatedDeliveryAt, deliveredAt | Date | | |
| shippingLabelUrl | String | | |
| metadata | Mixed | | |

---

## 11. Tracking

**Rôle :** Suivi détaillé des expéditions.

| Champ | Type | Index | Description |
|-------|------|-------|-------------|
| shipment | ObjectId → Shipment | unique | |
| events | [{date, location, description, status, raw}] | | Historique |
| lastEventAt, lastStatus | Date, String | | Cache |

---

## Statuts commande

| Statut | Description |
|--------|-------------|
| `pending` | En attente paiement |
| `paid` | Paiement reçu |
| `processing` | En préparation |
| `shipped` | Expédié |
| `delivered` | Livré |
| `cancelled` | Annulé |
| `refunded` | Remboursé |

---

## Index créés (performance)

| Collection | Index |
|------------|-------|
| users | email (unique), isActive, createdAt |
| admins | email (unique), role, isActive |
| categories | slug (unique), parent, isActive+order, text(fr,en,de) |
| products | slug (unique), category, status, text, price, variants.sku |
| orders | orderNumber (unique), user, status, createdAt, user+createdAt |
| payments | order, provider+providerPaymentId, status |
| carts | user (sparse), sessionId (sparse), expiresAt (TTL) |
| reviews | product, user, product+user (unique), product+status |
| coupons | code (unique), isActive+validFrom+validTo |
| shipments | order, trackingNumber, status |
| trackings | shipment (unique), lastEventAt |

---

## Gestion stock dynamique

- Produit sans variantes : champ `stock` direct
- Produit avec variantes : stock par variante, `totalStock` = somme des stocks
- Décrémentation : `product.decrementStock(qty, variantId?)` avant confirmation paiement
- Remise stock : `product.incrementStock(qty, variantId?)` en cas d'annulation/remboursement

---

## Gestion multilingue (FR, EN, DE)

Champs concernés : `name`, `description`, `shortDescription`, `alt` images, `seo.metaTitle`, `seo.metaDescription`.

Structure : `{ fr: String, en: String, de: String }`
