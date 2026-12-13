import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFF9F0] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white text-[#2B2118] border-2 border-[#EADFCC] rounded-3xl p-6 space-y-4 shadow-xl">
            <h1 className="font-serif-vn text-lg font-bold text-[#2B2118]">
              Không thể tải trang học tập
            </h1>
            <p className="text-sm text-[#6E5F51] leading-relaxed">
              Đã có sự cố kết nối hoặc dữ liệu. Vui lòng tải lại trang để tiếp tục học.
            </p>
            <p className="text-xs font-mono-num bg-[#FFF9F0] border border-[#EADFCC] text-[#2B2118] p-3 rounded-xl break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] transition-colors cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
