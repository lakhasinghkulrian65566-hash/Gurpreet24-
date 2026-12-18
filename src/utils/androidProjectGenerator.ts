import JSZip from 'jszip';
import type { ApkProjectConfig, GeneratedFile } from '../types/android';
import { ANDROID_PERMISSIONS } from '../types/android';
import { renderAllAndroidMipmaps } from './iconGenerator';

export function sanitizePackageId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned || 'com.example.app';
}

export function isValidPackageId(pkg: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg);
}

export function getPackagePath(pkg: string): string {
  return sanitizePackageId(pkg).replace(/\./g, '/');
}

export function slugifyAppName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'android-app'
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

function generateAndroidManifest(config: ApkProjectConfig): string {
  const selectedPermissions = ANDROID_PERMISSIONS.filter(
    (p) => p.required || config.permissions.includes(p.id)
  );
  const permissionLines = selectedPermissions
    .map((p) => `    <uses-permission android:name="${p.manifestName}" />`)
    .join('\n');

  const orientationAttr =
    config.orientation !== 'unspecified'
      ? `\n            android:screenOrientation="${config.orientation}"`
      : '';

  const cleartextAttr = config.allowCleartextTraffic
    ? `\n        android:usesCleartextTraffic="true"`
    : '';

  if (config.wrapperTarget === 'twa') {
    let host = 'example.com';
    try {
      host = new URL(config.webUrl).hostname || 'example.com';
    } catch {
      host = 'example.com';
    }

    return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

${permissionLines}

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppLauncher">${cleartextAttr}

        <meta-data
            android:name="asset_statements"
            android:resource="@string/asset_statements" />

        <activity
            android:name="com.google.androidbrowserhelper.trusted.LauncherActivity"
            android:exported="true"
            android:label="@string/app_name"${orientationAttr}>
            <meta-data
                android:name="android.support.customtabs.trusted.DEFAULT_URL"
                android:value="${escapeXml(config.webUrl)}" />
            <meta-data
                android:name="android.support.customtabs.trusted.STATUS_BAR_COLOR"
                android:resource="@color/status_bar_color" />
            <meta-data
                android:name="android.support.customtabs.trusted.SPLASH_IMAGE_DRAWABLE"
                android:resource="@mipmap/ic_launcher" />
            <meta-data
                android:name="android.support.customtabs.trusted.SPLASH_SCREEN_BACKGROUND_COLOR"
                android:resource="@color/splash_background" />

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${host}" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;
  }

  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

${permissionLines}

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"${cleartextAttr}
        android:theme="@style/Theme.AppLauncher">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:exported="true"${orientationAttr}>
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;
}

function generateAppBuildGradle(config: ApkProjectConfig): string {
  const pkg = sanitizePackageId(config.packageId);
  const extraDeps =
    config.wrapperTarget === 'twa'
      ? `    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")`
      : config.enablePullToRefresh
        ? `    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")`
        : '';

  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.targetSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = ${config.versionCode}
        versionName = "${config.versionName}"
    }

    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val hasReleaseKey = !System.getenv("ANDROID_KEYSTORE_PATH").isNullOrBlank()
            signingConfig = if (hasReleaseKey) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.webkit:webkit:1.11.0")
${extraDeps ? extraDeps + '\n' : ''}}
`;
}

function generateMainActivityKotlin(config: ApkProjectConfig): string {
  const pkg = sanitizePackageId(config.packageId);
  const entryTarget =
    config.sourceMode === 'html'
      ? '"file:///android_asset/www/index.html"'
      : `"${config.webUrl.replace(/"/g, '\\"')}"`;

  const hasGeo = config.permissions.includes('ACCESS_FINE_LOCATION');
  const hasCameraOrMic =
    config.permissions.includes('CAMERA') || config.permissions.includes('RECORD_AUDIO');

  return `package ${pkg}

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
${config.enablePullToRefresh ? 'import androidx.swiperefreshlayout.widget.SwipeRefreshLayout\n' : ''}
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("${config.statusBarColor}")
${
  config.fullscreenImmersive
    ? `        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        )`
    : ''
}

        webView = WebView(this)
        with(webView.settings) {
            javaScriptEnabled = ${config.enableJavaScript}
            domStorageEnabled = ${config.enableDomStorage}
            databaseEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            setGeolocationEnabled(${hasGeo})
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                callback?.invoke(origin, ${hasGeo}, false)
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                ${
                  hasCameraOrMic
                    ? 'request?.grant(request.resources)'
                    : 'request?.deny()'
                }
            }
        }

${
  config.enablePullToRefresh
    ? `        val swipeRefresh = SwipeRefreshLayout(this).apply {
            addView(webView)
            setOnRefreshListener {
                webView.reload()
                isRefreshing = false
            }
        }
        setContentView(swipeRefresh)`
    : `        setContentView(webView)`
}

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(${entryTarget})
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }
}
`;
}

function generateStringsXml(config: ApkProjectConfig): string {
  let host = 'example.com';
  try {
    host = new URL(config.webUrl).hostname || 'example.com';
  } catch {
    host = 'example.com';
  }

  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(config.appName)}</string>
    <string name="asset_statements" translatable="false">
        [{
            "relation": ["delegate_permission/common.handle_all_urls"],
            "target": {
                "namespace": "web",
                "site": "https://${host}"
            }
        }]
    </string>
</resources>
`;
}

function generateGithubWorkflow(config: ApkProjectConfig): string {
  const slug = slugifyAppName(config.appName);
  return `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Set up Android SDK
        uses: android-actions/setup-android@v3

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Build Release APK (unsigned or signed via Secrets)
        env:
          ANDROID_KEYSTORE_PASSWORD: \${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: \${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: \${{ secrets.ANDROID_KEY_PASSWORD }}
        run: gradle assembleRelease --no-daemon

      - name: Upload Debug APK
        uses: actions/upload-artifact@v4
        with:
          name: ${slug}-debug-apk
          path: app/build/outputs/apk/debug/*.apk

      - name: Upload Release APK
        uses: actions/upload-artifact@v4
        with:
          name: ${slug}-release-apk
          path: app/build/outputs/apk/release/*.apk
`;
}

export function generateAndroidProjectFiles(config: ApkProjectConfig): GeneratedFile[] {
  const pkg = sanitizePackageId(config.packageId);
  const pkgPath = getPackagePath(pkg);
  const slug = slugifyAppName(config.appName);

  const files: GeneratedFile[] = [
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      summary: 'Root Gradle project configuration and repository declarations',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${config.appName.replace(/"/g, '')}"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      summary: 'Top-level Android Gradle Plugin & Kotlin plugin versions',
      content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      summary: 'JVM heap tuning and AndroidX flags',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      summary: `App module config (${pkg}, minSdk ${config.minSdk}, targetSdk ${config.targetSdk})`,
      content: generateAppBuildGradle(config),
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'properties',
      summary: 'R8 / ProGuard keep rules for release APK shrinking',
      content: `-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      summary: 'App permissions, launcher activity, orientation, and icon bindings',
      content: generateAndroidManifest(config),
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      summary: 'Application display name and TWA asset statements',
      content: generateStringsXml(config),
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      summary: 'Status bar, splash screen, and adaptive icon background colors',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${config.iconBackgroundColor}</color>
    <color name="status_bar_color">${config.statusBarColor}</color>
    <color name="splash_background">${config.splashBackgroundColor}</color>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      summary: 'Android 12+ SplashScreen theme and NoActionBar base style',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.AppLauncher" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="android:statusBarColor">@color/status_bar_color</item>
        <item name="android:windowBackground">@color/splash_background</item>
        <item name="windowSplashScreenBackground">@color/splash_background</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item>
        <item name="postSplashScreenTheme">@style/Theme.AppCompat.DayNight.NoActionBar</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      summary: 'Android Adaptive Icon specification',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      summary: 'Android Adaptive Round Icon specification',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`,
    },
  ];

  if (config.wrapperTarget !== 'twa') {
    files.push({
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      summary: 'Kotlin MainActivity hosting configured WebView container',
      content: generateMainActivityKotlin(config),
    });
  }

  if (config.sourceMode === 'html' || config.wrapperTarget === 'capacitor') {
    files.push({
      path: 'app/src/main/assets/www/index.html',
      language: 'html',
      summary: 'Bundled offline HTML entry point packaged inside the APK assets',
      content: config.htmlContent,
    });
  }

  if (config.wrapperTarget === 'capacitor') {
    files.push({
      path: 'capacitor.config.json',
      language: 'json',
      summary: 'Capacitor CLI configuration for native plugin syncing',
      content: JSON.stringify(
        {
          appId: pkg,
          appName: config.appName,
          webDir: 'app/src/main/assets/www',
          ...(config.sourceMode === 'url'
            ? { server: { url: config.webUrl, cleartext: config.allowCleartextTraffic } }
            : {}),
          android: {
            backgroundColor: config.splashBackgroundColor,
            allowMixedContent: config.allowCleartextTraffic,
          },
        },
        null,
        2
      ),
    });
  }

  if (config.wrapperTarget === 'twa') {
    let host = 'https://example.com';
    try {
      host = new URL(config.webUrl).origin;
    } catch {
      host = 'https://example.com';
    }

    files.push({
      path: 'twa-manifest.json',
      language: 'json',
      summary: 'Bubblewrap Trusted Web Activity manifest',
      content: JSON.stringify(
        {
          packageId: pkg,
          host: host.replace(/^https?:\/\//, ''),
          name: config.appName,
          launcherName: config.appName.slice(0, 12),
          display: config.fullscreenImmersive ? 'fullscreen' : 'standalone',
          themeColor: config.statusBarColor,
          backgroundColor: config.splashBackgroundColor,
          startUrl: '/',
          appVersionName: config.versionName,
          appVersionCode: config.versionCode,
        },
        null,
        2
      ),
    });

    files.push({
      path: 'public/.well-known/assetlinks.json',
      language: 'json',
      summary: 'Deploy at /.well-known/assetlinks.json to remove Chrome address bar in TWA',
      content: JSON.stringify(
        [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: {
              namespace: 'android_app',
              package_name: pkg,
              sha256_cert_fingerprints: [config.sha256Fingerprint],
            },
          },
        ],
        null,
        2
      ),
    });
  }

  files.push({
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    summary: 'Automated GitHub Actions workflow that compiles downloadable .apk artifacts',
    content: generateGithubWorkflow(config),
  });

  files.push({
    path: 'BUILD_APK.md',
    language: 'markdown',
    summary: 'Step-by-step instructions to compile the .apk locally or in GitHub Actions',
    content: `# Building ${config.appName} (.apk)

Package ID: \`${pkg}\`  
Version: \`${config.versionName}\` (Build ${config.versionCode})

## Option 1: Automatic Cloud APK Build (No Local Android SDK Needed)

1. Create a new GitHub repository and push this extracted folder.
2. Open the **Actions** tab on GitHub and run **Build Android APK** (or push to \`main\`).
3. Download \`${slug}-debug-apk.zip\` from the workflow **Artifacts** section and install the \`.apk\` on any Android device.

## Option 2: Local Build via Android Studio

1. Open this folder in **Android Studio**.
2. Wait for Gradle Sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Locate the generated file at:
   \`app/build/outputs/apk/debug/app-debug.apk\`

## Option 3: Command Line (Gradle + JDK 17)

\`\`\`bash
gradle assembleDebug
\`\`\`

To generate a Play Store signing keystore:

\`\`\`bash
keytool -genkeypair -v -keystore release.keystore -alias ${slug} -keyalg RSA -keysize 2048 -validity 10000
\`\`\`
`,
  });

  return files;
}

export async function exportAndroidProjectZip(config: ApkProjectConfig): Promise<{
  blob: Blob;
  fileCount: number;
  filename: string;
}> {
  const zip = new JSZip();
  const textFiles = generateAndroidProjectFiles(config);
  const mipmaps = await renderAllAndroidMipmaps(config);

  for (const file of textFiles) {
    zip.file(file.path, file.content);
  }

  for (const [path, blob] of Object.entries(mipmaps)) {
    zip.file(path, blob);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug = slugifyAppName(config.appName);

  return {
    blob,
    fileCount: textFiles.length + Object.keys(mipmaps).length,
    filename: `${slug}-android-apk-project.zip`,
  };
}
