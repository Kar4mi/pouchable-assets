import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error UI offers clean recovery without crashing to home screen
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={s.root}>
          <Text style={s.title}>Algo salió mal</Text>
          <Text style={s.sub}>
            Pouchable encontró un error inesperado al mostrar esta pantalla. Tus registros están a salvo.
          </Text>
          <Pressable onPress={this.handleRetry} style={s.btn}>
            <Text style={s.btnTxt}>Reintentar</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  title: {
    color: '#F4F6F9',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  sub: {
    color: '#A1AAB8',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  btn: {
    backgroundColor: '#00E5A0',
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: 999,
  },
  btnTxt: {
    color: '#07100D',
    fontSize: 15,
    fontWeight: '800',
  },
});
