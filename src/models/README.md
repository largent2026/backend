# Schémas MongoDB - E-commerce Dyson Reconditionnés

## Vue d'ensemble des relations

```
User ─────┬──► Order ◄──── Payment
          │      │
          │      └──► Shipment ◄──── Tracking
          │
          ├──► Cart
          └──► Review ◄──── Product ◄──── Category
                    │
Coupon ◄─── Order   └──► Variants, Images, Characteristics
        ◄─── Cart
```

## Modèles

| Modèle | Description | Relations |
|--------|-------------|-----------|
| **User** | Clients e-commerce | Order, Cart, Review, Address |
| **Admin** | Staff back-office | — |
| **Category** | Catégories produits (arborescence) | Product, parent |
| **Product** | Produits Dyson | Category, Review |
| **Order** | Commandes | User, Payment, Coupon, Shipment |
| **Payment** | Paiements | Order |
| **Cart** | Paniers | User, Product, Coupon |
| **Review** | Avis clients | User, Product, Order |
| **Coupon** | Codes promo | Order, Cart |
| **Shipment** | Expéditions | Order, Tracking |
| **Tracking** | Suivi colis | Shipment |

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

## Index recommandés (créés dans les schémas)

- **User** : email (unique), isActive, createdAt
- **Admin** : email (unique), role, isActive
- **Category** : slug (unique), parent, isActive+order, text search
- **Product** : slug (unique), category, status, text search, price, variants.sku
- **Order** : orderNumber (unique), user, status, createdAt, user+createdAt
- **Payment** : order, provider+providerPaymentId, status
- **Cart** : user (sparse), sessionId (sparse), expiresAt (TTL)
- **Review** : product, user, product+user (unique), product+status
- **Coupon** : code (unique), isActive+validFrom+validTo
- **Shipment** : order, trackingNumber, status
- **Tracking** : shipment (unique), lastEventAt

## Utilisation

```javascript
const { User, Product, Order } = require('./models');

// Créer une commande
const order = await Order.create({ ... });

// Décrémenter stock produit
await product.decrementStock(2, variantId);
```
