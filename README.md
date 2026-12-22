# Ábaco · Simulador de factoraje

Prototipo para el caso de Head of Product de Ábaco. Ayuda a las pymes a entender cuánto pueden recibir al anticipar una factura, cuánto cuesta la operación y qué pasa si su cliente paga tarde.

**[Abrir el simulador en vivo](https://christoferarceg-source.github.io/abaco-case/)**

## Qué incluye

- **Simulador.** Estima el anticipo, los costos y cuánto recibirás cuando pague tu cliente. Permite simular hasta 30 días de atraso y compartir el resumen por WhatsApp o como PDF.
- **Operación ya financiada.** Una confirmación de desembolso de ejemplo abre el simulador con los datos originales de una operación ficticia.
- **Planificador de liquidez.** Compara tres opciones de factoraje y su impacto sobre una proyección de caja a 90 días usando datos sintéticos.
- **Vista interna.** Disponible desde el pie de página. Muestra indicadores de ejemplo filtrables por periodo y segmento.

## Cómo probarlo

Abre `index.html` en el navegador. El prototipo usa HTML, CSS y JavaScript estáticos.

Para probar la vista desde un servidor local, ejecuta este comando en la raíz del repositorio y abre [la vista local](http://localhost:8000/).

```sh
python3 -m http.server 8000
```

Prueba una factura de **US$ 10.000** a **60 días**. El anticipo es de **US$ 8.500**, el costo total estimado es de **US$ 525** y el pago al cobrar la factura es de **US$ 975**. Con 10 días de atraso, el cargo adicional estimado es de **US$ 85**.

## Supuestos del prototipo

Las tasas son las del caso ficticio y el interés se prorratea con meses de 30 días calendario. Si el comprador se atrasa más de 30 días, la empresa debe cubrir el saldo pendiente y Ábaco confirma la liquidación. El planificador y la vista interna usan datos de ejemplo. La interfaz de solicitud de anticipo es una demostración.
