# Builds the Android app without Android Studio: JDK 21 + Android SDK command-line tools.
# Used by `npm run android:apk:docker` (see README "Private trips and the Android app"), which mounts the repo on
# /work, a volume on /root/.gradle (Gradle cache) and one on /root/.android (the debug signing key: keep it, an
# update signed with another key does not install).
# linux/amd64 only: the SDK's build tools (aapt2) have no Linux arm64 build; Docker Desktop emulates it on Apple
# silicon.
FROM eclipse-temurin:21-jdk

RUN apt-get update && apt-get install -y --no-install-recommends unzip curl && rm -rf /var/lib/apt/lists/*

ENV ANDROID_HOME=/opt/android-sdk
ENV PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

# https://developer.android.com/studio#command-line-tools-only
ARG CMDLINE_TOOLS=17093898
RUN mkdir -p $ANDROID_HOME/cmdline-tools \
 && curl -fsSL -o /tmp/tools.zip https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS}_latest.zip \
 && unzip -q /tmp/tools.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
 && rm /tmp/tools.zip

# compileSdkVersion of android/variables.gradle and the build tools of its Android Gradle Plugin: what is missing
# is downloaded at every build (the licenses are accepted here)
RUN yes | sdkmanager --licenses > /dev/null \
 && sdkmanager "platform-tools" "platforms;android-37" "build-tools;36.0.0"

WORKDIR /work/android
CMD ["./gradlew", "assembleDebug", "--no-daemon", "--no-watch-fs"]
