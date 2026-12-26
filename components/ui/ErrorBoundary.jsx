import { Component } from 'react';
import { withTranslation } from 'react-i18next';
import { AlertTriangle, RotateCcw } from 'lucide-react';

class ErrorBoundaryBase extends Component {
  state = { error: null, resetKey: 0 };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Точка подключения внешнего логгера (Sentry и т.п.).
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  handleReset = () => {
    // Сбрасываем ошибку и полностью перемонтируем дочернее дерево модуля.
    this.setState((s) => ({ error: null, resetKey: s.resetKey + 1 }));
  };

  render() {
    const { t, children } = this.props;
    const { error, resetKey } = this.state;

    if (error) {
      return (
        <div role="alert" className="card mx-auto mt-8 max-w-xl p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
            <AlertTriangle size={24} aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">{t('errors.title')}</h2>
          <p className="mt-2 text-sm text-muted">{t('errors.description')}</p>
          {error?.message && (
            <p className="mt-3 break-words rounded-lg bg-subtle px-3 py-2 text-left font-mono text-xs text-muted">
              {error.message}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 dark:text-stone-900"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>{t('errors.reload')}</span>
          </button>
        </div>
      );
    }

    return <div key={resetKey} className="contents">{children}</div>;
  }
}

export default withTranslation()(ErrorBoundaryBase);
