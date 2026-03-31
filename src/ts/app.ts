/**
 * =====================================================
 * app.ts — Lumière & Sens
 * Application TypeScript principale
 *
 * Modules :
 * 1. AccessibilityManager   — dyslexie, zoom, daltonisme
 * 2. I18nManager            — traductions FR/EN/DE
 * 3. CartManager            — panier localStorage
 * 4. NavigationManager      — burger menu, dropdowns
 * 5. SearchManager          — recherche en direct
 * 6. CookieConsentManager   — RGPD/CCPA/PIPEDA
 * 7. NewsletterManager      — formulaire anti-spam
 * 8. ToastManager           — notifications utilisateur
 *
 * Compilation : tsc --target ES2020 --outFile public/js/app.js
 * =====================================================
 */

// =====================================================
// TYPES & INTERFACES
// =====================================================

/** Produit du catalogue */
interface Product {
  id: number;
  name: string;
  price: number;
  image?: string;
  category?: string;
  stock: number;
}

/** Article dans le panier */
interface CartItem {
  product: Product;
  quantity: number;
}

/** Structure des traductions */
interface Translations {
  [key: string]: string | Translations;
}

/** Options du toast */
interface ToastOptions {
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
}

/** Consentement cookies */
interface CookieConsent {
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
  timestamp: number;
}

// =====================================================
// MODULE 1 : ACCESSIBILITÉ
// Gère les 3 boutons : dyslexie, zoom, daltonisme
// =====================================================

class AccessibilityManager {
  private static readonly STORAGE_KEY = 'ls_a11y_prefs';

  // Préférences actuelles de l'utilisateur
  private prefs = {
    dyslexia: false,
    zoomLevel: 0, // 0=normal, 1=+20%, 2=+40%
    colorblind: false,
  };

  constructor() {
    this.loadPreferences();
    this.bindEvents();
    this.applyAllPreferences();
  }

  /**
   * Charge les préférences sauvegardées depuis localStorage
   * Permet de mémoriser les réglages d'une session à l'autre
   */
  private loadPreferences(): void {
    try {
      const saved = localStorage.getItem(AccessibilityManager.STORAGE_KEY);
      if (saved) {
        this.prefs = { ...this.prefs, ...JSON.parse(saved) };
      }
    } catch {
      // localStorage peut être bloqué (mode privé strict)
      console.warn('A11y: impossible de lire localStorage');
    }
  }

  /** Sauvegarde les préférences dans localStorage */
  private savePreferences(): void {
    try {
      localStorage.setItem(
        AccessibilityManager.STORAGE_KEY,
        JSON.stringify(this.prefs)
      );
    } catch {
      console.warn('A11y: impossible d\'écrire dans localStorage');
    }
  }

  /** Lie les événements aux 3 boutons d'accessibilité */
  private bindEvents(): void {
    // Bouton Dyslexie
    const btnDyslexia = document.getElementById('btn-dyslexia');
    btnDyslexia?.addEventListener('click', () => this.toggleDyslexia());

    // Bouton Zoom
    const btnZoom = document.getElementById('btn-zoom');
    btnZoom?.addEventListener('click', () => this.cycleZoom());

    // Bouton Daltonien
    const btnColorblind = document.getElementById('btn-colorblind');
    btnColorblind?.addEventListener('click', () => this.toggleColorblind());
  }

  /**
   * Active/désactive la police pour dyslexiques (OpenDyslexic)
   * Modifie la classe CSS sur <html> et met à jour aria-pressed
   */
  toggleDyslexia(): void {
    this.prefs.dyslexia = !this.prefs.dyslexia;
    document.documentElement.classList.toggle('mode-dyslexia', this.prefs.dyslexia);

    const btn = document.getElementById('btn-dyslexia');
    btn?.setAttribute('aria-pressed', String(this.prefs.dyslexia));

    // Annonce pour les lecteurs d'écran (aria-live est sur toast-container)
    ToastManager.show({
      message: this.prefs.dyslexia
        ? 'Police dyslexique activée'
        : 'Police dyslexique désactivée',
      type: 'info',
      duration: 2500,
    });

    this.savePreferences();
  }

  /**
   * Cycle le niveau de zoom texte : 0 → 1 → 2 → 0
   * WCAG 1.4.4 : le texte doit pouvoir être agrandi à 200%
   * sans perte de contenu ni fonctionnalité
   */
  cycleZoom(): void {
    this.prefs.zoomLevel = (this.prefs.zoomLevel + 1) % 3;

    // Supprime les classes précédentes
    document.documentElement.classList.remove('zoom-level-1', 'zoom-level-2');

    if (this.prefs.zoomLevel > 0) {
      document.documentElement.classList.add(`zoom-level-${this.prefs.zoomLevel}`);
    }

    const btn = document.getElementById('btn-zoom');
    const labels = ['A+', 'A++', 'A'];
    const labelEl = btn?.querySelector('.a11y-btn__label');
    if (labelEl) labelEl.textContent = labels[this.prefs.zoomLevel];

    btn?.setAttribute('aria-pressed', String(this.prefs.zoomLevel > 0));

    const zoomPercents = ['Normal (100%)', 'Grand (120%)', 'Très grand (140%)'];
    ToastManager.show({
      message: `Taille du texte : ${zoomPercents[this.prefs.zoomLevel]}`,
      type: 'info',
      duration: 2000,
    });

    this.savePreferences();
  }

  /**
   * Active/désactive le filtre daltonien (deutéranopie)
   * Applique un filtre SVG sur tout le body
   */
  toggleColorblind(): void {
    this.prefs.colorblind = !this.prefs.colorblind;
    document.documentElement.classList.toggle('mode-colorblind', this.prefs.colorblind);

    const btn = document.getElementById('btn-colorblind');
    btn?.setAttribute('aria-pressed', String(this.prefs.colorblind));

    ToastManager.show({
      message: this.prefs.colorblind
        ? 'Filtre daltonien activé (deutéranopie)'
        : 'Filtre daltonien désactivé',
      type: 'info',
      duration: 2500,
    });

    this.savePreferences();
  }

  /** Applique toutes les préférences sauvegardées au chargement */
  private applyAllPreferences(): void {
    if (this.prefs.dyslexia) {
      document.documentElement.classList.add('mode-dyslexia');
      document.getElementById('btn-dyslexia')?.setAttribute('aria-pressed', 'true');
    }

    if (this.prefs.zoomLevel > 0) {
      document.documentElement.classList.add(`zoom-level-${this.prefs.zoomLevel}`);
      document.getElementById('btn-zoom')?.setAttribute('aria-pressed', 'true');
    }

    if (this.prefs.colorblind) {
      document.documentElement.classList.add('mode-colorblind');
      document.getElementById('btn-colorblind')?.setAttribute('aria-pressed', 'true');
    }
  }
}

// =====================================================
// MODULE 2 : INTERNATIONALISATION (i18n)
// Gère FR / EN / DE avec traductions JSON inline
// =====================================================

class I18nManager {
  private static readonly STORAGE_KEY = 'ls_lang';
  private currentLang: string = 'fr';

  // Dictionnaires de traduction
  private readonly translations: Record<string, Translations> = {
    fr: {
      nav: {
        home: 'Accueil', shop: 'Boutique', collections: 'Collections',
        candles: 'Bougies', perfumes: "Parfums d'intérieur",
        giftsets: 'Coffrets cadeaux', new: 'Nouveautés',
        about: 'Notre histoire', contact: 'Contact',
      },
      home: {
        hero: {
          title: "L'art de la lumière chez vous",
          subtitle: "Bougies artisanales et parfums d'intérieur\nfabriqués en France, livrés dans le monde entier",
          cta: 'Découvrir la collection',
          cta2: 'Notre savoir-faire',
        },
        featured: {
          title: 'Nos bestsellers',
          subtitle: 'Les préférés de nos clients, semaine après semaine',
          viewAll: 'Voir toute la boutique',
        },
        testimonials: { title: 'Ce qu\'ils en disent' },
        story: {
          eyebrow: 'Notre histoire',
          title: 'Chaque bougie, une intention',
          body1: 'Née en 2019 dans un atelier lyonnais, Lumière & Sens fabrique des bougies et parfums d\'intérieur à partir d\'ingrédients 100% naturels.',
          body2: 'Chaque composition est pensée pour créer une atmosphère unique.',
          cta: 'En savoir plus',
        },
      },
      usp: {
        quality: 'Ingrédients naturels certifiés',
        delivery: 'Livraison offerte dès 50€',
        handmade: 'Fait main, en France',
        support: 'Service client 7j/7',
      },
      product: {
        addToCart: 'Ajouter', outOfStock: 'Rupture de stock',
        addedToCart: 'Ajouté au panier !',
      },
      cart: {
        title: 'Votre panier', empty: 'Votre panier est vide',
        subtotal: 'Sous-total', checkout: 'Commander',
        continueShopping: 'Continuer mes achats',
      },
      newsletter: {
        title: '-10% sur votre première commande',
        subtitle: 'Inscrivez-vous à notre newsletter et recevez un code promo exclusif.',
        label: 'Votre adresse email', submit: "Je m'inscris",
        hint: 'Pas de spam. Désinscription en 1 clic.',
        success: "Merci ! Vérifiez votre boîte mail pour votre code promo.",
        error: 'Une erreur est survenue. Veuillez réessayer.',
      },
      a11y: {
        dyslexia: 'Police dyslexique', zoom: 'Zoom texte',
        colorblind: 'Mode daltonien',
      },
      cookie: {
        title: '🍪 Gestion des cookies',
        text: 'Nous utilisons des cookies pour améliorer votre expérience.',
        accept: 'Tout accepter', customize: 'Personnaliser', reject: 'Tout refuser',
      },
      footer: {
        tagline: "Bougies artisanales & parfums d'intérieur",
        shop: 'Boutique', info: 'Informations', legal: 'Légal',
        delivery: 'Livraison & retours', press: 'Espace presse',
        cgv: 'CGV', privacy: 'Confidentialité', mentions: 'Mentions légales',
        cookies: 'Cookies', accessibility: 'Accessibilité',
        payment: 'Paiements sécurisés', rights: 'Tous droits réservés.',
        made: 'Conçu et fabriqué en France 🇫🇷', promo: 'Promotions',
      },
    },

    en: {
      nav: {
        home: 'Home', shop: 'Shop', collections: 'Collections',
        candles: 'Candles', perfumes: 'Home fragrances',
        giftsets: 'Gift sets', new: 'New arrivals',
        about: 'Our story', contact: 'Contact',
      },
      home: {
        hero: {
          title: 'The art of light, at home',
          subtitle: 'Handcrafted candles and home fragrances\nmade in France, shipped worldwide',
          cta: 'Discover the collection',
          cta2: 'Our craft',
        },
        featured: {
          title: 'Our bestsellers',
          subtitle: 'Customer favorites, week after week',
          viewAll: 'View all products',
        },
        testimonials: { title: 'What they say' },
        story: {
          eyebrow: 'Our story',
          title: 'Every candle, an intention',
          body1: 'Born in 2019 in a Lyon workshop, Lumière & Sens crafts candles and home fragrances from 100% natural ingredients.',
          body2: 'Every blend is designed to create a unique atmosphere.',
          cta: 'Learn more',
        },
      },
      usp: {
        quality: 'Certified natural ingredients',
        delivery: 'Free shipping from €50',
        handmade: 'Handmade in France',
        support: 'Customer service 7 days a week',
      },
      product: {
        addToCart: 'Add to cart', outOfStock: 'Out of stock',
        addedToCart: 'Added to cart!',
      },
      cart: {
        title: 'Your cart', empty: 'Your cart is empty',
        subtotal: 'Subtotal', checkout: 'Checkout',
        continueShopping: 'Continue shopping',
      },
      newsletter: {
        title: '10% off your first order',
        subtitle: 'Subscribe to our newsletter and receive an exclusive promo code.',
        label: 'Your email address', submit: 'Subscribe',
        hint: 'No spam. Unsubscribe with one click.',
        success: 'Thank you! Check your inbox for your promo code.',
        error: 'An error occurred. Please try again.',
      },
      a11y: {
        dyslexia: 'Dyslexia font', zoom: 'Text zoom',
        colorblind: 'Colorblind mode',
      },
      cookie: {
        title: '🍪 Cookie settings',
        text: 'We use cookies to improve your shopping experience.',
        accept: 'Accept all', customize: 'Customize', reject: 'Reject all',
      },
      footer: {
        tagline: 'Handcrafted candles & home fragrances',
        shop: 'Shop', info: 'Information', legal: 'Legal',
        delivery: 'Delivery & returns', press: 'Press room',
        cgv: 'Terms', privacy: 'Privacy', mentions: 'Legal notice',
        cookies: 'Cookies', accessibility: 'Accessibility',
        payment: 'Secure payments', rights: 'All rights reserved.',
        made: 'Designed & made in France 🇫🇷', promo: 'Sale',
      },
    },

    de: {
      nav: {
        home: 'Startseite', shop: 'Shop', collections: 'Kollektionen',
        candles: 'Kerzen', perfumes: 'Raumduft',
        giftsets: 'Geschenksets', new: 'Neuheiten',
        about: 'Unsere Geschichte', contact: 'Kontakt',
      },
      home: {
        hero: {
          title: 'Die Kunst des Lichts zu Hause',
          subtitle: 'Handgefertigte Kerzen und Raumdüfte\naus Frankreich, weltweit versandt',
          cta: 'Kollektion entdecken',
          cta2: 'Unser Handwerk',
        },
        featured: {
          title: 'Unsere Bestseller',
          subtitle: 'Kundenlieblings, Woche für Woche',
          viewAll: 'Alle Produkte ansehen',
        },
        testimonials: { title: 'Was sie sagen' },
        story: {
          eyebrow: 'Unsere Geschichte',
          title: 'Jede Kerze, eine Absicht',
          body1: 'Gegründet 2019 in einem Lyoner Atelier, stellt Lumière & Sens Kerzen aus 100% natürlichen Zutaten her.',
          body2: 'Jede Komposition schafft eine einzigartige Atmosphäre.',
          cta: 'Mehr erfahren',
        },
      },
      usp: {
        quality: 'Zertifizierte Naturzutaten',
        delivery: 'Kostenloser Versand ab 50€',
        handmade: 'Handgemacht in Frankreich',
        support: 'Kundendienst 7 Tage die Woche',
      },
      product: {
        addToCart: 'In den Warenkorb', outOfStock: 'Nicht vorrätig',
        addedToCart: 'In den Warenkorb gelegt!',
      },
      cart: {
        title: 'Ihr Warenkorb', empty: 'Ihr Warenkorb ist leer',
        subtotal: 'Zwischensumme', checkout: 'Zur Kasse',
        continueShopping: 'Weiter einkaufen',
      },
      newsletter: {
        title: '10% Rabatt auf Ihre erste Bestellung',
        subtitle: 'Abonnieren Sie unseren Newsletter und erhalten Sie einen exklusiven Rabattcode.',
        label: 'Ihre E-Mail-Adresse', submit: 'Anmelden',
        hint: 'Kein Spam. Abmeldung mit einem Klick.',
        success: 'Danke! Prüfen Sie Ihre E-Mails für Ihren Rabattcode.',
        error: 'Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.',
      },
      a11y: {
        dyslexia: 'Dyslexie-Schrift', zoom: 'Textgröße',
        colorblind: 'Farbenblind-Modus',
      },
      cookie: {
        title: '🍪 Cookie-Einstellungen',
        text: 'Wir verwenden Cookies, um Ihr Einkaufserlebnis zu verbessern.',
        accept: 'Alle akzeptieren', customize: 'Anpassen', reject: 'Alle ablehnen',
      },
      footer: {
        tagline: 'Handgefertigte Kerzen & Raumdüfte',
        shop: 'Shop', info: 'Informationen', legal: 'Rechtliches',
        delivery: 'Lieferung & Rücksendung', press: 'Presse',
        cgv: 'AGB', privacy: 'Datenschutz', mentions: 'Impressum',
        cookies: 'Cookies', accessibility: 'Barrierefreiheit',
        payment: 'Sichere Zahlung', rights: 'Alle Rechte vorbehalten.',
        made: 'Entworfen und hergestellt in Frankreich 🇫🇷', promo: 'Sale',
      },
    },
  };

  constructor() {
    // Langue depuis localStorage, sinon langue navigateur, sinon FR
    const saved = localStorage.getItem(I18nManager.STORAGE_KEY);
    const browserLang = navigator.language.split('-')[0];
    this.currentLang = saved || (this.translations[browserLang] ? browserLang : 'fr');

    this.applyLanguage(this.currentLang);
    this.bindEvents();
  }

  /**
   * Résout une clé pointée comme "nav.home" dans l'objet de traductions
   * Retourne la clé si la traduction n'existe pas (fallback)
   */
  private resolve(key: string, lang?: string): string {
    const parts = key.split('.');
    let obj: Translations | string = this.translations[lang || this.currentLang] || this.translations['fr'];

    for (const part of parts) {
      if (typeof obj === 'object' && obj !== null && part in obj) {
        obj = obj[part];
      } else {
        return key; // Clé non trouvée → retourne la clé brute
      }
    }

    return typeof obj === 'string' ? obj : key;
  }

  /** Traduit une clé dans la langue courante */
  t(key: string): string {
    return this.resolve(key);
  }

  /**
   * Applique la langue à toute la page via attributs data-i18n
   * Met à jour html[lang] et le sélecteur de langue
   */
  applyLanguage(lang: string): void {
    if (!this.translations[lang]) {
      console.warn(`i18n: langue "${lang}" non supportée`);
      return;
    }

    this.currentLang = lang;
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('data-lang', lang);

    // Mettre à jour tous les éléments avec data-i18n
    const elements = document.querySelectorAll<HTMLElement>('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        const translation = this.resolve(key, lang);
        if (translation !== key) {
          el.textContent = translation;
        }
      }
    });

    // Mettre à jour le sélecteur de langue affiché
    const langCurrent = document.getElementById('lang-current');
    if (langCurrent) {
      langCurrent.textContent = lang.toUpperCase();
    }

    // Mettre à jour les options du sélecteur
    const langOptions = document.querySelectorAll<HTMLElement>('[data-lang]');
    langOptions.forEach(option => {
      const parent = option.closest('[role="option"]');
      parent?.setAttribute('aria-selected', String(option.getAttribute('data-lang') === lang));
    });

    // Sauvegarder
    localStorage.setItem(I18nManager.STORAGE_KEY, lang);
  }

  /** Lie les boutons du sélecteur de langue */
  private bindEvents(): void {
    const langBtn = document.getElementById('lang-btn');
    const langDropdown = document.getElementById('lang-dropdown');

    // Toggle du dropdown langue
    langBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isExpanded = langBtn.getAttribute('aria-expanded') === 'true';
      langBtn.setAttribute('aria-expanded', String(!isExpanded));
      if (langDropdown) {
        langDropdown.hidden = isExpanded;
      }
    });

    // Clic sur une option de langue
    document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang');
        if (lang) {
          this.applyLanguage(lang);
          // Fermer le dropdown
          langBtn?.setAttribute('aria-expanded', 'false');
          if (langDropdown) langDropdown.hidden = true;
        }
      });
    });

    // Fermer le dropdown au clic extérieur
    document.addEventListener('click', (e) => {
      if (!e.target || !(e.target as Element).closest('.lang-switcher')) {
        langBtn?.setAttribute('aria-expanded', 'false');
        if (langDropdown) langDropdown.hidden = true;
      }
    });

    // Navigation clavier dans le dropdown (flèches)
    langDropdown?.addEventListener('keydown', (e) => {
      const items = langDropdown.querySelectorAll<HTMLButtonElement>('button');
      const current = document.activeElement;
      const idx = Array.from(items).indexOf(current as HTMLButtonElement);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === 'Escape') {
        langBtn?.setAttribute('aria-expanded', 'false');
        if (langDropdown) langDropdown.hidden = true;
        langBtn?.focus();
      }
    });
  }

  getLang(): string {
    return this.currentLang;
  }
}

// =====================================================
// MODULE 3 : PANIER
// Stockage localStorage + gestion quantités + mise à jour UI
// =====================================================

class CartManager {
  private static readonly STORAGE_KEY = 'ls_cart';
  private items: CartItem[] = [];

  constructor() {
    this.load();
    this.updateCartUI();
  }

  /** Charge le panier depuis localStorage */
  private load(): void {
    try {
      const saved = localStorage.getItem(CartManager.STORAGE_KEY);
      this.items = saved ? JSON.parse(saved) : [];
    } catch {
      this.items = [];
    }
  }

  /** Sauvegarde le panier dans localStorage */
  private save(): void {
    try {
      localStorage.setItem(CartManager.STORAGE_KEY, JSON.stringify(this.items));
    } catch {
      console.warn('Cart: impossible de sauvegarder');
    }
  }

  /**
   * Ajoute un produit au panier
   * Si le produit existe déjà, incrémente la quantité
   * Vérifie le stock disponible
   */
  addItem(product: Product, quantity: number = 1): boolean {
    // Vérification du stock (côté client, validé aussi côté serveur)
    if (product.stock <= 0) {
      ToastManager.show({ message: 'Produit en rupture de stock', type: 'error' });
      return false;
    }

    const existing = this.items.find(item => item.product.id === product.id);

    if (existing) {
      const newQty = existing.quantity + quantity;
      if (newQty > product.stock) {
        ToastManager.show({
          message: `Stock limité : ${product.stock} disponible(s)`,
          type: 'warning',
        });
        existing.quantity = product.stock;
      } else {
        existing.quantity = newQty;
      }
    } else {
      this.items.push({ product, quantity: Math.min(quantity, product.stock) });
    }

    this.save();
    this.updateCartUI();

    ToastManager.show({
      message: `${product.name} ajouté au panier`,
      type: 'success',
    });

    return true;
  }

  /** Retire un article du panier */
  removeItem(productId: number): void {
    this.items = this.items.filter(item => item.product.id !== productId);
    this.save();
    this.updateCartUI();
  }

  /** Modifie la quantité d'un article */
  updateQuantity(productId: number, quantity: number): void {
    if (quantity <= 0) {
      this.removeItem(productId);
      return;
    }

    const item = this.items.find(i => i.product.id === productId);
    if (item) {
      item.quantity = Math.min(quantity, item.product.stock);
      this.save();
      this.updateCartUI();
    }
  }

  /** Vide le panier */
  clear(): void {
    this.items = [];
    this.save();
    this.updateCartUI();
  }

  /** Calcule le total du panier */
  getTotal(): number {
    return this.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }

  /** Retourne le nombre d'articles */
  getCount(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  getItems(): CartItem[] {
    return [...this.items];
  }

  /**
   * Met à jour le badge panier dans le header
   * et l'aria-label du bouton (WCAG : annonce aux lecteurs d'écran)
   */
  private updateCartUI(): void {
    const count = this.getCount();
    const badge = document.getElementById('cart-count');
    const cartBtn = document.querySelector<HTMLAnchorElement>('.cart-btn');

    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('has-items', count > 0);
    }

    if (cartBtn) {
      cartBtn.setAttribute(
        'aria-label',
        `Panier — ${count} article${count !== 1 ? 's' : ''}`
      );
    }
  }
}

// =====================================================
// MODULE 4 : NAVIGATION
// Burger menu, sous-menus, fermeture au clic extérieur
// =====================================================

class NavigationManager {
  private burgerBtn: HTMLButtonElement | null;
  private navMenu: HTMLElement | null;
  private isMenuOpen = false;

  constructor() {
    this.burgerBtn = document.querySelector<HTMLButtonElement>('#burger-btn');
    this.navMenu = document.querySelector<HTMLElement>('#nav-menu')?.closest('.main-nav') ?? null;
    this.bindEvents();
    this.setupDropdowns();
    this.setupKeyboardNavigation();
  }

  /** Ouvre ou ferme le menu mobile */
  private toggleMenu(open?: boolean): void {
    this.isMenuOpen = open !== undefined ? open : !this.isMenuOpen;

    // Mettre à jour aria-expanded sur le bouton burger
    this.burgerBtn?.setAttribute('aria-expanded', String(this.isMenuOpen));

    // Ajouter/supprimer la classe CSS du panel
    this.navMenu?.classList.toggle('is-open', this.isMenuOpen);

    // Bloquer le scroll de la page quand le menu est ouvert
    document.body.style.overflow = this.isMenuOpen ? 'hidden' : '';

    // Annonce pour les lecteurs d'écran
    this.burgerBtn?.setAttribute(
      'aria-label',
      this.isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu de navigation'
    );

    // Focus management : lors de l'ouverture, focus sur le premier lien
    if (this.isMenuOpen) {
      const firstLink = this.navMenu?.querySelector<HTMLElement>('a, button');
      setTimeout(() => firstLink?.focus(), 100); // Délai pour l'animation CSS
    }
  }

  /** Configure les événements de navigation */
  private bindEvents(): void {
    // Clic sur burger
    this.burgerBtn?.addEventListener('click', () => this.toggleMenu());

    // Fermer au clic sur l'overlay (fond semi-transparent)
    document.addEventListener('click', (e) => {
      if (
        this.isMenuOpen &&
        !this.navMenu?.contains(e.target as Node) &&
        e.target !== this.burgerBtn &&
        !this.burgerBtn?.contains(e.target as Node)
      ) {
        this.toggleMenu(false);
      }
    });

    // Fermer avec la touche Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMenuOpen) {
        this.toggleMenu(false);
        this.burgerBtn?.focus(); // Retour du focus au burger
      }
    });

    // Scroll header
    this.setupScrollBehavior();
  }

  /** Gère les sous-menus dropdown */
  private setupDropdowns(): void {
    const dropdownTriggers = document.querySelectorAll<HTMLButtonElement>('.nav-link--dropdown');

    dropdownTriggers.forEach(trigger => {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';

        // Fermer tous les autres dropdowns
        dropdownTriggers.forEach(t => {
          if (t !== trigger) t.setAttribute('aria-expanded', 'false');
        });

        trigger.setAttribute('aria-expanded', String(!isExpanded));
      });
    });

    // Fermer dropdowns au clic extérieur
    document.addEventListener('click', () => {
      dropdownTriggers.forEach(t => t.setAttribute('aria-expanded', 'false'));
    });
  }

  /**
   * Navigation clavier complète dans les menus
   * WCAG 2.1.1 : toutes les fonctionnalités accessibles au clavier
   */
  private setupKeyboardNavigation(): void {
    const navMenu = document.getElementById('nav-menu');
    if (!navMenu) return;

    navMenu.addEventListener('keydown', (e) => {
      const focusable = Array.from(
        navMenu.querySelectorAll<HTMLElement>('a, button')
      ).filter(el => !el.closest('[aria-hidden="true"]'));

      const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);

      // Tab trap dans le menu mobile ouvert
      if (this.isMenuOpen && e.key === 'Tab') {
        if (e.shiftKey && currentIndex === 0) {
          e.preventDefault();
          this.burgerBtn?.focus();
        } else if (!e.shiftKey && currentIndex === focusable.length - 1) {
          e.preventDefault();
          this.burgerBtn?.focus();
        }
      }
    });
  }

  /** Ajoute une classe .scrolled au header lors du défilement */
  private setupScrollBehavior(): void {
    const header = document.querySelector<HTMLElement>('.site-header');
    if (!header) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        header.classList.toggle('scrolled', !entry.isIntersecting);
      },
      { rootMargin: '-70px 0px 0px 0px', threshold: 0 }
    );

    const sentinel = document.createElement('div');
    sentinel.style.height = '1px';
    document.body.insertBefore(sentinel, document.body.firstChild);
    observer.observe(sentinel);
  }
}

// =====================================================
// MODULE 5 : RECHERCHE
// Recherche en direct avec debounce
// =====================================================

class SearchManager {
  private searchBtn: HTMLElement | null;
  private searchBar: HTMLElement | null;
  private searchInput: HTMLInputElement | null;
  private searchResults: HTMLElement | null;
  private searchClose: HTMLElement | null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.searchBtn = document.getElementById('search-btn');
    this.searchBar = document.getElementById('search-bar');
    this.searchInput = document.querySelector<HTMLInputElement>('#search-input');
    this.searchResults = document.getElementById('search-results');
    this.searchClose = document.getElementById('search-close');
    this.bindEvents();
  }

  private bindEvents(): void {
    // Ouvrir/fermer la barre de recherche
    this.searchBtn?.addEventListener('click', () => this.toggleSearch(true));
    this.searchClose?.addEventListener('click', () => this.toggleSearch(false));

    // Fermer avec Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.searchBar?.hidden) {
        this.toggleSearch(false);
      }
    });

    // Recherche avec debounce (300ms — évite trop de requêtes)
    this.searchInput?.addEventListener('input', () => {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => this.performSearch(), 300);
    });
  }

  private toggleSearch(open: boolean): void {
    if (this.searchBar) {
      this.searchBar.hidden = !open;
    }
    if (open) {
      // Focus automatique sur l'input (UX + WCAG)
      setTimeout(() => this.searchInput?.focus(), 100);
    } else {
      this.searchBtn?.focus();
      if (this.searchResults) this.searchResults.innerHTML = '';
    }
  }

  /**
   * Effectue la recherche via l'API PHP
   * En cas d'erreur réseau, affiche un message accessible
   */
  private async performSearch(): Promise<void> {
    const query = this.searchInput?.value.trim();
    if (!query || query.length < 2) {
      if (this.searchResults) this.searchResults.innerHTML = '';
      return;
    }

    try {
      const response = await fetch(
        `src/php/search.php?q=${encodeURIComponent(query)}&lang=${document.documentElement.lang}`,
        { signal: AbortSignal.timeout(5000) }
      );
      const results: Product[] = await response.json();

      this.renderResults(results, query);
    } catch {
      if (this.searchResults) {
        this.searchResults.innerHTML = `<p class="search-no-results" role="status">Erreur de recherche. Veuillez réessayer.</p>`;
      }
    }
  }

  private renderResults(results: Product[], query: string): void {
    if (!this.searchResults) return;

    if (results.length === 0) {
      this.searchResults.innerHTML = `
        <p class="search-no-results" role="status" aria-live="polite">
          Aucun résultat pour "${this.escapeHtml(query)}"
        </p>`;
      return;
    }

    // Annonce du nombre de résultats pour les lecteurs d'écran
    const html = `
      <p class="sr-only" role="status" aria-live="polite">${results.length} résultat(s) trouvé(s)</p>
      ${results.slice(0, 6).map(p => `
        <a href="produit.html?id=${p.id}" class="search-result-item" role="option">
          <span class="search-result-name">${this.escapeHtml(p.name)}</span>
          <span class="search-result-price">${p.price.toFixed(2)} €</span>
        </a>
      `).join('')}
    `;

    this.searchResults.innerHTML = html;
  }

  /** Sécurise les chaînes insérées dans le DOM (anti-XSS) */
  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

// =====================================================
// MODULE 6 : CONSENTEMENT COOKIES (RGPD/CCPA/PIPEDA)
// =====================================================

class CookieConsentManager {
  private static readonly STORAGE_KEY = 'ls_cookie_consent';

  constructor() {
    // Vérifier si le consentement a déjà été donné
    const saved = localStorage.getItem(CookieConsentManager.STORAGE_KEY);
    if (!saved) {
      // Afficher la bannière au chargement (délai pour UX)
      setTimeout(() => this.showBanner(), 2000);
    } else {
      this.applyConsent(JSON.parse(saved));
    }

    this.bindEvents();
  }

  private showBanner(): void {
    const banner = document.getElementById('cookie-banner');
    if (banner) {
      banner.hidden = false;
      // Focus sur le bouton "Accepter" (WCAG : gestion du focus)
      setTimeout(() => {
        document.getElementById('cookie-accept')?.focus();
      }, 100);
    }
  }

  private hideBanner(): void {
    const banner = document.getElementById('cookie-banner');
    if (banner) banner.hidden = true;
  }

  private bindEvents(): void {
    document.getElementById('cookie-accept')?.addEventListener('click', () => {
      this.saveConsent({ analytics: true, marketing: true, preferences: true, timestamp: Date.now() });
      this.hideBanner();
    });

    document.getElementById('cookie-reject')?.addEventListener('click', () => {
      this.saveConsent({ analytics: false, marketing: false, preferences: false, timestamp: Date.now() });
      this.hideBanner();
    });
  }

  private saveConsent(consent: CookieConsent): void {
    localStorage.setItem(CookieConsentManager.STORAGE_KEY, JSON.stringify(consent));
    this.applyConsent(consent);
  }

  /**
   * Applique le consentement : charge les scripts analytics
   * seulement si l'utilisateur a accepté
   */
  private applyConsent(consent: CookieConsent): void {
    if (consent.analytics) {
      // Charger Google Analytics / Matomo ici
      // this.loadAnalytics();
    }
    if (consent.marketing) {
      // Charger pixels Facebook / Meta ici
    }
  }
}

// =====================================================
// MODULE 7 : NEWSLETTER
// Validation + envoi AJAX + anti-spam honeypot
// =====================================================

class NewsletterManager {
  constructor() {
    this.bindEvents();
  }

  private bindEvents(): void {
    const form = document.getElementById('newsletter-form');
    form?.addEventListener('submit', (e) => this.handleSubmit(e));
  }

  private async handleSubmit(e: Event): Promise<void> {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const emailInput = form.querySelector<HTMLInputElement>('#newsletter-email');
    const errorEl = document.getElementById('newsletter-error');
    const submitBtn = form.querySelector<HTMLButtonElement>('[type="submit"]');

    if (!emailInput || !errorEl) return;

    // Anti-spam : vérifier le honeypot
    const honeypot = form.querySelector<HTMLInputElement>('[name="website"]');
    if (honeypot?.value) return; // Bot détecté

    // Validation email
    if (!this.isValidEmail(emailInput.value)) {
      errorEl.textContent = 'Adresse email invalide. Ex : votre@email.com';
      errorEl.hidden = false;
      emailInput.setAttribute('aria-invalid', 'true');
      emailInput.focus();
      return;
    }

    // Réinitialiser erreurs
    errorEl.hidden = true;
    emailInput.removeAttribute('aria-invalid');

    // État chargement
    if (submitBtn) {
      submitBtn.classList.add('is-loading');
      submitBtn.disabled = true;
    }

    try {
      const formData = new FormData(form);
      const response = await fetch('src/php/newsletter.php', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        ToastManager.show({
          message: "Merci ! Vérifiez votre boîte mail pour votre code promo.",
          type: 'success',
          duration: 5000,
        });
        form.reset();
      } else {
        errorEl.textContent = result.message || "Une erreur est survenue.";
        errorEl.hidden = false;
      }
    } catch {
      errorEl.textContent = "Erreur réseau. Veuillez réessayer.";
      errorEl.hidden = false;
    } finally {
      if (submitBtn) {
        submitBtn.classList.remove('is-loading');
        submitBtn.disabled = false;
      }
    }
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}

// =====================================================
// MODULE 8 : TOAST NOTIFICATIONS
// Feedback utilisateur non-intrusif, accessible
// =====================================================

class ToastManager {
  private static container: HTMLElement | null = null;

  /**
   * Affiche une notification toast
   * @param options Message, type et durée
   */
  static show(options: ToastOptions): void {
    if (!this.container) {
      this.container = document.getElementById('toast-container');
    }
    if (!this.container) return;

    const { message, type = 'info', duration = 4000 } = options;

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    // WCAG : role="status" pour les messages non-critiques
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    // Icône selon le type
    const icons: Record<string, string> = {
      success: '✓',
      error: '✕',
      info: 'ℹ',
      warning: '⚠',
    };

    toast.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${icons[type]}</span>
      <span class="toast-message">${message}</span>
      <button class="toast-close" aria-label="Fermer cette notification">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;

    // Fermer manuellement
    toast.querySelector('.toast-close')?.addEventListener('click', () => {
      this.remove(toast);
    });

    this.container.appendChild(toast);

    // Auto-suppression après `duration` ms
    setTimeout(() => this.remove(toast), duration);
  }

  private static remove(toast: HTMLElement): void {
    toast.style.animation = 'toastOut 0.2s ease forwards';
    setTimeout(() => toast.remove(), 200);
  }
}

// =====================================================
// GESTIONNAIRE D'AJOUT AU PANIER
// Lie tous les boutons "Ajouter au panier" de la page
// =====================================================

class QuickAddManager {
  private cart: CartManager;

  constructor(cart: CartManager) {
    this.cart = cart;
    this.bindAll();
  }

  /**
   * Lie tous les boutons quick-add présents sur la page
   * Compatible avec chargement dynamique (MutationObserver)
   */
  private bindAll(): void {
    // Délégation d'événement sur le document (supporte le lazy loading)
    document.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest<HTMLButtonElement>('.product-card__quick-add');
      if (!btn) return;

      const product: Product = {
        id: parseInt(btn.dataset.productId || '0', 10),
        name: btn.dataset.productName || 'Produit',
        price: parseFloat(btn.dataset.productPrice || '0'),
        stock: parseInt(btn.dataset.productStock || '99', 10),
      };

      // Animation du bouton
      btn.classList.add('is-loading');
      setTimeout(() => btn.classList.remove('is-loading'), 800);

      this.cart.addItem(product);
    });
  }
}

// =====================================================
// INITIALISATION
// Point d'entrée : instancie tous les modules
// =====================================================

document.addEventListener('DOMContentLoaded', () => {
  // Mise à jour de l'année dans le footer
  const yearEl = document.getElementById('footer-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Instanciation dans l'ordre correct (certains modules dépendent d'autres)
  const i18n = new I18nManager();
  const cart = new CartManager();
  const a11y = new AccessibilityManager();
  const nav = new NavigationManager();
  const search = new SearchManager();
  const cookies = new CookieConsentManager();
  const newsletter = new NewsletterManager();
  const quickAdd = new QuickAddManager(cart);

  // Exposer cart en global pour les pages produit (produit.html)
  (window as any).LumiereSensCart = cart;
  (window as any).LumiereSensI18n = i18n;

  // Log de confirmation (à supprimer en production)
  console.info('🕯️ Lumière & Sens — Application chargée');
  console.info('  Langue :', i18n.getLang());
  console.info('  Panier :', cart.getCount(), 'article(s)');
});
