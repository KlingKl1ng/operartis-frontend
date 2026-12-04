import { Modal } from '../../../app-shared/ui';
import type { Translator } from '../i18n';
import { ParameterForm, type ParameterFormProps } from './Sidebar';

/**
 * The parameters of one product, in a popup of its own: the sidebar holds the
 * values for all products, this holds what the product has of its own. Each
 * value says which of the two it is; an own value can be given up again.
 */
export function ProductParametersDialog({ product, form, onClose, t }: { product: string; form: ParameterFormProps; onClose: () => void; t: Translator }) {
  return (
    <Modal title={t('productParametersOf', product)} onClose={onClose} closeLabel={t('close')} width={420}>
      {/* Remounted per product so a half-typed number never carries over to another product. */}
      <div className="inv-product-params" key={product}>
        <p className="inv-hint">{t('productParametersHint')}</p>
        <ParameterForm {...form} />
      </div>
    </Modal>
  );
}
