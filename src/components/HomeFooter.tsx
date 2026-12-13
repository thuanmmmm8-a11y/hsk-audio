import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Compass,
  Facebook,
  Gamepad2,
  Globe,
  GraduationCap,
  HelpCircle,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import {
  DEFAULT_SITE_HOME_CONFIG,
  QUICK_LINK_COLUMNS,
  type QuickLinkItem,
} from '../data/homeContent';
import type { SiteHomeConfig } from '../types/hsk';

const GOAT_HERO_BOOK_SRC = '/src/assets/images/goat_hero_hsk_book_1796982879194.jpg';
const FOOTER_WINTER_SRC = '/src/assets/images/goat_gift_footer_1796982879067.jpg';

interface HomeFooterProps {
  siteConfig?: SiteHomeConfig;
  onQuickLink: (item: QuickLinkItem) => void;
  onOpenVipModal: () => void;
  onOpenHelpModal: () => void;
}

export const HomeFooter: React.FC<HomeFooterProps> = ({
  siteConfig = DEFAULT_SITE_HOME_CONFIG,
  onQuickLink,
  onOpenVipModal,
  onOpenHelpModal,
}) => {
  const [expandedCols, setExpandedCols] = useState<Record<string, boolean>>({});
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);

  const toggleColumn = (colId: string) => {
    setExpandedCols((prev) => ({ ...prev, [colId]: !prev[colId] }));
  };

  const colIcons: Record<string, React.ReactNode> = {
    'ql-vocab': <BookOpen className="w-4 h-4 text-[#1E5B3A]" />,
    'ql-grammar': <GraduationCap className="w-4 h-4 text-[#C8282E]" />,
    'ql-tools': <Wrench className="w-4 h-4 text-[#8E5B24]" />,
    'ql-explore': <Compass className="w-4 h-4 text-[#1E5B3A]" />,
    'ql-featured': <Sparkles className="w-4 h-4 text-[#C8282E]" />,
  };

  return (
    <div className="space-y-6 pt-2" data-testid="home-quick-links-and-footer">
      {/* KHU LIÊN KẾT NHANH (5 cột, viền trên kẹo gậy) */}
      <section className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_28px_-12px_rgba(43,33,24,0.08)]">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        <div className="p-5 sm:p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5 lg:gap-0 lg:divide-x lg:divide-[#EADFCC]">
          {QUICK_LINK_COLUMNS.map((col, colIdx) => {
            const isExpanded = Boolean(expandedCols[col.id]);
            const visibleLinks = isExpanded ? col.links : col.links.slice(0, 3);
            return (
              <div
                key={col.id}
                className={`space-y-3 ${colIdx > 0 ? 'lg:pl-5' : ''} lg:pr-4`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#FFF3E0] border border-[#EADFCC] flex items-center justify-center shrink-0">
                    {colIcons[col.id]}
                  </span>
                  <h3 className="font-serif-vn text-sm sm:text-base font-extrabold text-[#2B2118]">
                    {col.title}
                  </h3>
                </div>

                <ul className="space-y-1.5">
                  {visibleLinks.map((item) => (
                    <li key={item.label}>
                      <button
                        type="button"
                        onClick={() => onQuickLink(item)}
                        className="text-left text-xs sm:text-[13px] font-semibold text-[#6E5F51] hover:text-[#C8282E] transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => toggleColumn(col.id)}
                  className="min-h-[30px] px-3 py-1 rounded-full bg-[#FCE8EC] hover:bg-[#FAD6DD] text-[#C8282E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>{isExpanded ? 'Thu gọn' : 'Xem thêm'}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* FOOTER THẺ 1: Thương hiệu Dê An An + 4 cột liên kết + Cảnh tuyết Noel */}
      <footer className="space-y-4">
        <div className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_28px_-12px_rgba(43,33,24,0.08)]">
          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Cột trái: Linh vật Dê An An ôm sách HSK + Thông tin nền tảng */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-[#1E5B3A] border-2 border-[#EADFCC] overflow-hidden flex items-center justify-center shrink-0">
                  {!logoImgFailed ? (
                    <img
                      src={GOAT_HERO_BOOK_SRC}
                      alt="Dê An An ôm sách HSK"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Sparkles className="w-7 h-7 text-[#F6C453]" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif-vn text-xl font-extrabold text-[#C8282E]">
                      {siteConfig.brandName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] font-mono-num text-[11px] font-extrabold">
                      v3.0
                    </span>
                  </div>
                  <p className="text-[10px] font-extrabold tracking-[0.14em] uppercase text-[#1E5B3A] mt-0.5">
                    {siteConfig.brandSubtitle}
                  </p>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
                {siteConfig.brandDescription}
              </p>

              <div className="space-y-1.5 text-xs text-[#6E5F51]">
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#C8282E] shrink-0" />
                  <span>{siteConfig.address}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                  <span className="font-mono-num">{siteConfig.phone}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {[
                  { label: 'Facebook', icon: <Facebook className="w-4 h-4" />, onClick: onOpenHelpModal },
                  { label: 'YouTube', icon: <Youtube className="w-4 h-4" />, onClick: onOpenHelpModal },
                  { label: 'Cộng đồng', icon: <MessageCircle className="w-4 h-4" />, onClick: onOpenHelpModal },
                  { label: 'Website', icon: <Globe className="w-4 h-4" />, onClick: onOpenHelpModal },
                ].map((social) => (
                  <button
                    key={social.label}
                    type="button"
                    aria-label={social.label}
                    onClick={social.onClick}
                    className="w-9 h-9 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FCE8EC] text-[#2B2118] hover:text-[#C8282E] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {social.icon}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 cột link có icon pastel & tag Hot / Mới / Free / VIP */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-5">
              {/* Col 1 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center">
                    <Compass className="w-3.5 h-3.5" />
                  </span>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2118]">
                    LIÊN KẾT NHANH
                  </h4>
                </div>
                <ul className="space-y-2 text-xs font-semibold text-[#6E5F51]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Thi thử HSK', action: 'exam' })}
                      className="hover:text-[#C8282E] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Thi thử HSK</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[10px] font-extrabold">
                        Hot
                      </span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Truyện HSK Audio', action: 'stories' })}
                      className="hover:text-[#C8282E] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Truyện Audio</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#FFF4D6] text-[#8E5B24] text-[10px] font-extrabold">
                        Mới
                      </span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Từ vựng HSK 1–9', action: 'vocab', level: 1 })}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Từ vựng HSK 1–9
                    </button>
                  </li>
                </ul>
              </div>

              {/* Col 2 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#FCE8EC] text-[#C8282E] flex items-center justify-center">
                    <Gamepad2 className="w-3.5 h-3.5" />
                  </span>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2118]">
                    HÁN NGỮ HSK 3.0
                  </h4>
                </div>
                <ul className="space-y-2 text-xs font-semibold text-[#6E5F51]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Kho Trò chơi', action: 'games' })}
                      className="hover:text-[#C8282E] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Kho Game HSK</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                        Free
                      </span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenVipModal}
                      className="hover:text-[#C8282E] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Huy hiệu VIP</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#F6C453]/35 text-[#8E5B24] text-[10px] font-extrabold">
                        VIP
                      </span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Bảng Vinh danh', action: 'progress' })}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Bảng Vinh danh
                    </button>
                  </li>
                </ul>
              </div>

              {/* Col 3 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#FFF4D6] text-[#8E5B24] flex items-center justify-center">
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2118]">
                    HỖ TRỢ
                  </h4>
                </div>
                <ul className="space-y-2 text-xs font-semibold text-[#6E5F51]">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenHelpModal}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Cẩm nang sử dụng
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: 'Test trình độ', action: 'tools', toolId: 'placement' })}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Kiểm tra trình độ
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onQuickLink({ label: '214 Bộ thủ', action: 'tools', toolId: 'radicals' })}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Tra 214 Bộ thủ
                    </button>
                  </li>
                </ul>
              </div>

              {/* Col 4 */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#E3F4FA] text-[#1E5B3A] flex items-center justify-center">
                    <Scale className="w-3.5 h-3.5" />
                  </span>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2118]">
                    PHÁP LÝ
                  </h4>
                </div>
                <ul className="space-y-2 text-xs font-semibold text-[#6E5F51]">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenHelpModal}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Điều khoản sử dụng
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenHelpModal}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Chính sách bảo mật
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenHelpModal}
                      className="hover:text-[#C8282E] cursor-pointer"
                    >
                      Quy chuẩn học liệu
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Đáy thẻ: Dải cảnh tuyết xanh nhạt uốn lượn với cây thông, nhà bánh gừng, người tuyết, dê con ôm quà */}
          <div className="relative w-full h-48 sm:h-60 overflow-hidden bg-[#E3F4FA] border-t border-[#EADFCC]">
            {!sceneImgFailed ? (
              <img
                src={FOOTER_WINTER_SRC}
                alt="Dê An An ôm hộp quà bên cây thông Noel, người tuyết và nhà bánh gừng"
                referrerPolicy="no-referrer"
                onError={() => setSceneImgFailed(true)}
                className="w-full h-full object-cover object-bottom"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sm font-bold text-[#1E5B3A]">
                Chúc bạn học tập thật vui trong mùa lễ hội cùng Dê An An!
              </div>
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 32"
              preserveAspectRatio="none"
              className="pointer-events-none absolute top-0 inset-x-0 w-full h-5"
            >
              <path
                d="M0,0 L1200,0 L1200,12 C960,28 720,4 500,20 C280,34 120,8 0,18 Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
        </div>

        {/* FOOTER THẺ 2: Thông tin pháp lý mẫu + miễn trừ trách nhiệm + viền dưới sọc kẹo gậy */}
        <div className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_6px_22px_-14px_rgba(43,33,24,0.08)]">
          <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6E5F51]">
            <div className="space-y-1">
              <p className="font-bold text-[#2B2118]">
                {siteConfig.companyLine}
              </p>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>Địa chỉ: {siteConfig.address}</span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#C8282E]" />
                  <span>{siteConfig.email}</span>
                </span>
              </p>
            </div>
            <p className="text-[11px] text-[#6E5F51]/90 max-w-md leading-relaxed">
              {siteConfig.disclaimer}
            </p>
          </div>
          <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        </div>
      </footer>
    </div>
  );
};
