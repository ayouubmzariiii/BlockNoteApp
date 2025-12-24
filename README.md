# Block Note App

A custom-built, organized note-taking application designed to help my father manage his personal and professional life efficiently. This project was created with love to provide a simple yet powerful tool for organizing thoughts, tasks, and media.

## 📖 Story Behind the Project

This application was developed specifically for my father, who needed a reliable and personalized way to organize his notes. Existing apps were either too complex or didn't fit his specific workflow. Block Note App attempts to bridge that gap by offering a clean interface with support for:

-   **Text Notes:** Quick and easy text entry.
-   **Audio Notes:** Voice recordings for when typing isn't convenient.
-   **Video Notes:** Visual reminders and captures.

## ✨ Features

-   **Multi-Media Support:** Create notes with text, audio, or video.
-   **Cross-Platform:** Runs on Web, iOS, and Android (via Expo).
-   **Persistent Storage:**
    -   Notes are saved locally on the device.
    -   Web version supports persistent text and audio (via Base64 encoding).
-   **Clean UI:** Minimalist design focused on readability and ease of use.
-   **Date Organization:** Notes are automatically timestamped.

## 🚀 Getting Started

### Prerequisites

-   Node.js installed
-   npm or yarn
-   Expo Go app (for mobile testing)

### Installation

1.  Clone the repository:
    ```bash
    git clone <repository-url>
    cd BlockNoteApp
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

### Running the App

-   **Run on Web:**
    ```bash
    npm run web
    ```
    This will open the app in your default browser.

-   **Run on Mobile:**
    ```bash
    npx expo start
    ```
    Scan the QR code with the Expo Go app on your Android or iOS device.

## 🛠️ Built With

-   [React Native](https://reactnative.dev/)
-   [Expo](https://expo.dev/)
-   [React Native Async Storage](https://react-native-async-storage.github.io/async-storage/)

## 📝 License

This project is personal and created for family use. Feel free to learn from it!
