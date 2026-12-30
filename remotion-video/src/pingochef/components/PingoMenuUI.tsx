import React from "react";
import { Img, staticFile } from "remotion";
import { Heart, Search, ShoppingBag, Flame, Sparkles, Utensils, Coffee, Wine, CakeSlice } from "lucide-react";
import { FONTS } from "../fonts";

export type MenuThemeId = "burger-dark" | "oriental" | "neon" | "bistro";

type MenuThemeConfig = {
  id: MenuThemeId;
  brandName: string;
  subtitle: string;
  badgeLabel: string;
  bg: string;
  surface: string;
  surfaceBorder: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSecondary: string;
  pillActiveBg: string;
  pillActiveText: string;
  heroPhoto: string;
  categories: readonly { id: string; label: string; icon: "flame" | "utensils" | "wine" | "cake" | "coffee" }[];
  featuredItem: {
    name: string;
    desc: string;
    oldPrice: string;
    price: string;
    photo: string;
    likes: number;
    tag: string;
  };
  secondItem: {
    name: string;
    desc: string;
    price: string;
    photo: string;
    likes: number;
  };
};

export const MENU_THEMES: Record<MenuThemeId, MenuThemeConfig> = {
  "burger-dark": {
    id: "burger-dark",
    brandName: "Rua do Burger",
    subtitle: "Hamburgueria Artesanal",
    badgeLabel: "TEMA DARK BORDÔ",
    bg: "#120B0E",
    surface: "#1E1418",
    surfaceBorder: "rgba(255, 120, 56, 0.22)",
    text: "#FFF9F5",
    textMuted: "#B8A6AC",
    accent: "#F25C2A",
    accentSecondary: "#8C182B",
    pillActiveBg: "#8C182B",
    pillActiveText: "#FFFFFF",
    heroPhoto: "pingochef/photos/burger_hero.jpg",
    categories: [
      { id: "inicio", label: "Início", icon: "flame" },
      { id: "burgers", label: "Burgers", icon: "utensils" },
      { id: "porcoes", label: "Porções", icon: "utensils" },
      { id: "drinks", label: "Drinks", icon: "wine" },
    ],
    featuredItem: {
      name: "Smash Duplo Cheddar",
      desc: "Pão brioche, 2x smash 100g, cheddar cremoso e molho da casa.",
      oldPrice: "R$ 38,00",
      price: "R$ 32,90",
      photo: "pingochef/photos/burger_hero.jpg",
      likes: 148,
      tag: "Mais pedido",
    },
    secondItem: {
      name: "Fritas Artesanais",
      desc: "Crocantes com páprica defumada e aioli de alho assado.",
      price: "R$ 22,00",
      photo: "pingochef/photos/fries.jpg",
      likes: 94,
    },
  },
  oriental: {
    id: "oriental",
    brandName: "Koji Sushi Bar",
    subtitle: "Culinária Japonesa",
    badgeLabel: "TEMA ORIENTAL SAKURA",
    bg: "#FCF6EF",
    surface: "#FFFFFF",
    surfaceBorder: "rgba(155, 28, 49, 0.22)",
    text: "#221215",
    textMuted: "#7A5D61",
    accent: "#A61C2E",
    accentSecondary: "#D96B43",
    pillActiveBg: "#9B1C31",
    pillActiveText: "#FFFFFF",
    heroPhoto: "pingochef/photos/sushi.jpg",
    categories: [
      { id: "inicio", label: "Início", icon: "flame" },
      { id: "burgers", label: "Combinados", icon: "utensils" },
      { id: "porcoes", label: "Sashimis", icon: "utensils" },
      { id: "drinks", label: "Saquês", icon: "wine" },
    ],
    featuredItem: {
      name: "Combo Salmão Premium",
      desc: "16 peças frescas com uramaki especial, joe maçaricado e cebolinha.",
      oldPrice: "R$ 74,00",
      price: "R$ 64,90",
      photo: "pingochef/photos/sushi.jpg",
      likes: 215,
      tag: "Chef indica",
    },
    secondItem: {
      name: "Pizza Carpaccio",
      desc: "Base crocante com salmão fresco e toque cítrico.",
      price: "R$ 42,00",
      photo: "pingochef/photos/pizza.jpg",
      likes: 88,
    },
  },
  neon: {
    id: "neon",
    brandName: "Nocturne Bar",
    subtitle: "Drinks & Gastrobar",
    badgeLabel: "TEMA NEON NIGHTLIFE",
    bg: "#0B0714",
    surface: "#150F26",
    surfaceBorder: "rgba(244, 63, 148, 0.45)",
    text: "#FAF7FF",
    textMuted: "#B0A4C8",
    accent: "#F43F94",
    accentSecondary: "#38E8FF",
    pillActiveBg: "linear-gradient(135deg, #F43F94 0%, #8B5CF6 100%)",
    pillActiveText: "#FFFFFF",
    heroPhoto: "pingochef/photos/drink.jpg",
    categories: [
      { id: "inicio", label: "Início", icon: "flame" },
      { id: "burgers", label: "Autorais", icon: "wine" },
      { id: "porcoes", label: "Petiscos", icon: "utensils" },
      { id: "drinks", label: "Shots", icon: "wine" },
    ],
    featuredItem: {
      name: "Smoked Citrus Negroni",
      desc: "Gin botânico, laranja desidratada, alecrim defumado e gelo cristal.",
      oldPrice: "R$ 44,00",
      price: "R$ 36,00",
      photo: "pingochef/photos/drink.jpg",
      likes: 184,
      tag: "Hit da noite",
    },
    secondItem: {
      name: "Smash Noturno",
      desc: "Burger artesanal na brasa com queijo maçaricado.",
      price: "R$ 34,00",
      photo: "pingochef/photos/burger_2.jpg",
      likes: 112,
    },
  },
  bistro: {
    id: "bistro",
    brandName: "Atelier Café",
    subtitle: "Confeitaria & Cafés",
    badgeLabel: "TEMA CLÁSSICO BISTRÔ",
    bg: "#F8F3EC",
    surface: "#FFFFFF",
    surfaceBorder: "rgba(180, 142, 92, 0.34)",
    text: "#241B16",
    textMuted: "#7E6D61",
    accent: "#9E6A36",
    accentSecondary: "#6E1423",
    pillActiveBg: "#2A1F1A",
    pillActiveText: "#F8F3EC",
    heroPhoto: "pingochef/photos/dessert.jpg",
    categories: [
      { id: "inicio", label: "Início", icon: "coffee" },
      { id: "burgers", label: "Doces", icon: "cake" },
      { id: "porcoes", label: "Cafés", icon: "coffee" },
      { id: "drinks", label: "Combos", icon: "flame" },
    ],
    featuredItem: {
      name: "Brownie Belga 70%",
      desc: "Casquinha crocante, miolo macio de cacau belga e flor de sal.",
      oldPrice: "R$ 26,00",
      price: "R$ 21,90",
      photo: "pingochef/photos/dessert.jpg",
      likes: 163,
      tag: "Favorito",
    },
    secondItem: {
      name: "Focaccia Artesanal",
      desc: "Fermentação natural 48h com azeite e alecrim fresco.",
      price: "R$ 28,00",
      photo: "pingochef/photos/pizza.jpg",
      likes: 79,
    },
  },
};

type PingoMenuUIProps = {
  readonly themeId: MenuThemeId;
  readonly activeCategoryIndex?: number;
  readonly scrollY?: number;
  readonly liked?: boolean;
  readonly likeScale?: number;
  readonly highlightMostLiked?: boolean;
  readonly showUrlBar?: boolean;
  readonly highlightCategoryPulse?: number;
};

const renderCatIcon = (icon: string, color: string) => {
  const props = { size: 16, color, strokeWidth: 2.3 };
  switch (icon) {
    case "flame":
      return <Flame {...props} />;
    case "wine":
      return <Wine {...props} />;
    case "cake":
      return <CakeSlice {...props} />;
    case "coffee":
      return <Coffee {...props} />;
    default:
      return <Utensils {...props} />;
  }
};

export const PingoMenuUI: React.FC<PingoMenuUIProps> = ({
  themeId,
  activeCategoryIndex = 0,
  scrollY = 0,
  liked = false,
  likeScale = 1,
  highlightMostLiked = false,
  showUrlBar = false,
  highlightCategoryPulse = 0,
}) => {
  const t = MENU_THEMES[themeId];
  const isOriental = themeId === "oriental";
  const isNeon = themeId === "neon";
  const isBistro = themeId === "bistro";

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: t.bg,
        color: t.text,
        fontFamily: FONTS.sans,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Subtle Oriental Seigaiha Wave pattern overlay */}
      {isOriental && (
        <svg
          width="100%"
          height="100%"
          style={{ position: "absolute", inset: 0, opacity: 0.09, pointerEvents: "none" }}
        >
          <defs>
            <pattern id="seigaiha" width="60" height="30" patternUnits="userSpaceOnUse">
              <path
                d="M0 30 A30 30 0 0 1 60 30 M10 30 A20 20 0 0 1 50 30 M20 30 A10 10 0 0 1 40 30"
                fill="none"
                stroke="#9B1C31"
                strokeWidth="1.6"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#seigaiha)" />
        </svg>
      )}

      {/* Subtle Neon glow */}
      {isNeon && (
        <div
          style={{
            position: "absolute",
            top: -80,
            right: -60,
            width: 300,
            height: 300,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(244,63,148,0.28) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Optional Browser Link Bar */}
      {showUrlBar && (
        <div
          style={{
            position: "absolute",
            top: 56,
            left: 22,
            right: 22,
            height: 44,
            borderRadius: 22,
            background: "rgba(255,255,255,0.12)",
            backdropFilter: "blur(10px)",
            border: "1px solid rgba(255,255,255,0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            zIndex: 40,
            color: "#FFFFFF",
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: "0.01em",
          }}
        >
          <span style={{ color: "#4ADE80", fontSize: 14 }}>●</span>
          <span>pingochef.com/ruadoburger</span>
        </div>
      )}

      {/* Scrolling Menu Content */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          translate: `0px ${-scrollY}px`,
        }}
      >
        {/* Hero Banner */}
        <div style={{ position: "relative", height: 270, overflow: "hidden" }}>
          <Img
            src={staticFile(t.heroPhoto)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: isOriental || isBistro
                ? "linear-gradient(180deg, rgba(20,10,12,0.35) 0%, rgba(20,10,12,0.08) 45%, rgba(252,246,239,1) 100%)"
                : `linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.15) 45%, ${t.bg} 100%)`,
            }}
          />

          {/* Top icons (Search & Bag like real PingoChef) */}
          <div
            style={{
              position: "absolute",
              top: showUrlBar ? 112 : 60,
              left: 22,
              right: 22,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{
                padding: "6px 13px",
                borderRadius: 999,
                background: "rgba(15,10,14,0.62)",
                border: "1px solid rgba(255,255,255,0.22)",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Sparkles size={13} color="#FF7838" />
              <span>Aberto agora</span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "rgba(15,10,14,0.62)",
                  border: "1px solid rgba(255,255,255,0.22)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Search size={18} color="#FFFFFF" />
              </div>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "rgba(15,10,14,0.62)",
                  border: "1px solid rgba(255,255,255,0.22)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ShoppingBag size={18} color="#FFFFFF" />
              </div>
            </div>
          </div>
        </div>

        {/* Brand Header */}
        <div
          style={{
            marginTop: -46,
            padding: "0 24px",
            position: "relative",
            zIndex: 5,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: isOriental ? 22 : "50%",
              overflow: "hidden",
              border: `3.5px solid ${t.accent}`,
              background: "#6E1423",
              boxShadow: isNeon
                ? "0 0 24px rgba(244,63,148,0.65)"
                : "0 12px 28px rgba(0,0,0,0.3)",
            }}
          >
            <Img
              src={staticFile("pingochef/brand/icon-pinguim.webp")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
          <div
            style={{
              marginTop: 10,
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            {t.brandName}
          </div>
          <div
            style={{
              fontSize: 15,
              color: t.textMuted,
              fontWeight: 600,
              marginTop: 2,
            }}
          >
            {isBistro ? `— ${t.subtitle} —` : t.subtitle}
          </div>
        </div>

        {/* Category Pills Bar (Intuitive Navigation!) */}
        <div
          style={{
            marginTop: 22,
            padding: "0 20px",
            display: "flex",
            gap: 10,
            overflow: "hidden",
          }}
        >
          {t.categories.map((cat, idx) => {
            const active = idx === activeCategoryIndex;
            const pulseGlow = active && highlightCategoryPulse > 0;
            return (
              <div
                key={cat.id}
                style={{
                  padding: "11px 16px",
                  borderRadius: isOriental ? 14 : 999,
                  background: active ? t.pillActiveBg : t.surface,
                  border: `1.5px solid ${active ? t.accent : t.surfaceBorder}`,
                  color: active ? t.pillActiveText : t.text,
                  fontSize: 15,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  whiteSpace: "nowrap",
                  boxShadow: pulseGlow
                    ? `0 0 ${24 * highlightCategoryPulse}px ${t.accent}`
                    : active
                      ? "0 8px 18px rgba(0,0,0,0.22)"
                      : "none",
                  scale: pulseGlow ? String(1 + 0.06 * highlightCategoryPulse) : "1",
                }}
              >
                {renderCatIcon(cat.icon, active ? t.pillActiveText : t.accent)}
                <span>{cat.label}</span>
              </div>
            );
          })}
        </div>

        {/* Section: Os Mais Curtidos */}
        <div style={{ padding: "24px 20px 0 20px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 14px",
                borderRadius: 999,
                background: highlightMostLiked ? t.accent : t.surface,
                border: `1.5px solid ${highlightMostLiked ? t.accent : t.surfaceBorder}`,
                color: highlightMostLiked ? "#FFFFFF" : t.text,
                fontSize: 16,
                fontWeight: 800,
                boxShadow: highlightMostLiked ? `0 0 28px ${t.accent}` : "none",
              }}
            >
              <Heart
                size={16}
                color={highlightMostLiked ? "#FFFFFF" : "#FF4B6E"}
                fill={highlightMostLiked ? "#FFFFFF" : "#FF4B6E"}
              />
              <span>Os Mais Curtidos</span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 700, color: t.accent }}>
              Ver todos →
            </span>
          </div>

          {/* Hero Featured Product Card */}
          <div
            style={{
              borderRadius: isOriental ? 18 : 26,
              background: t.surface,
              border: `2px solid ${highlightMostLiked ? t.accent : t.surfaceBorder}`,
              overflow: "hidden",
              boxShadow: highlightMostLiked
                ? `0 18px 42px rgba(242, 92, 42, 0.28)`
                : "0 14px 32px rgba(0,0,0,0.18)",
            }}
          >
            <div style={{ position: "relative", height: 225, overflow: "hidden" }}>
              <Img
                src={staticFile(t.featuredItem.photo)}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              {/* Tag badge */}
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  left: 14,
                  padding: "6px 13px",
                  borderRadius: 999,
                  background: t.accent,
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  boxShadow: "0 6px 16px rgba(0,0,0,0.3)",
                }}
              >
                <Flame size={14} color="#FFF" fill="#FFF" />
                <span>{t.featuredItem.tag}</span>
              </div>

              {/* Likes pill */}
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  right: 14,
                  padding: "6px 13px",
                  borderRadius: 999,
                  background: liked ? "#FF3B6B" : "rgba(15,10,14,0.72)",
                  border: "1px solid rgba(255,255,255,0.22)",
                  color: "#FFFFFF",
                  fontSize: 15,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  scale: String(likeScale),
                }}
              >
                <Heart size={15} color="#FFFFFF" fill="#FFFFFF" />
                <span>{t.featuredItem.likes + (liked ? 1 : 0)}</span>
              </div>
            </div>

            <div style={{ padding: "16px 18px 18px 18px" }}>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>
                {t.featuredItem.name}
              </div>
              <div
                style={{
                  fontSize: 14,
                  color: t.textMuted,
                  marginTop: 5,
                  lineHeight: 1.38,
                }}
              >
                {t.featuredItem.desc}
              </div>
              <div
                style={{
                  marginTop: 14,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: 9 }}>
                  <span
                    style={{
                      fontSize: 15,
                      color: t.textMuted,
                      textDecoration: "line-through",
                      fontWeight: 600,
                    }}
                  >
                    {t.featuredItem.oldPrice}
                  </span>
                  <span
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: t.accent,
                    }}
                  >
                    {t.featuredItem.price}
                  </span>
                </div>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: t.accent,
                    color: "#FFFFFF",
                    fontSize: 26,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: `0 8px 18px rgba(242,92,42,0.38)`,
                  }}
                >
                  +
                </div>
              </div>
            </div>
          </div>

          {/* Second Compact Horizontal Card */}
          <div
            style={{
              marginTop: 14,
              borderRadius: isOriental ? 16 : 22,
              background: t.surface,
              border: `1.5px solid ${t.surfaceBorder}`,
              padding: 12,
              display: "flex",
              gap: 14,
              alignItems: "center",
            }}
          >
            <Img
              src={staticFile(t.secondItem.photo)}
              style={{
                width: 92,
                height: 92,
                borderRadius: 16,
                objectFit: "cover",
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{t.secondItem.name}</div>
              <div style={{ fontSize: 13, color: t.textMuted, marginTop: 3, lineHeight: 1.3 }}>
                {t.secondItem.desc}
              </div>
              <div
                style={{
                  marginTop: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontSize: 19, fontWeight: 800, color: t.accent }}>
                  {t.secondItem.price}
                </span>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: t.textMuted,
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Heart size={13} color="#FF4B6E" fill="#FF4B6E" /> {t.secondItem.likes}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
