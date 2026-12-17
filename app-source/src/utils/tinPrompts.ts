import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Product } from '../data/catalog';

export function promptRepeatDepletedTin(
  finishedTin: { product: Product; purchasePrice: number },
  openTin: (params: { product: Product; price?: number }) => void
) {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  Alert.alert(
    'Lata terminada',
    `Has agotado ${finishedTin.product.brandName} ${finishedTin.product.name}. Se ha archivado en Terminadas.\n\n¿Quieres abrir otra lata igual?`,
    [
      { text: 'Más tarde', style: 'cancel' },
      {
        text: 'Abrir otra igual',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          openTin({ product: finishedTin.product, price: finishedTin.purchasePrice });
        },
      },
    ]
  );
}
