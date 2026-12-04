plugins {
    id("com.android.application")
}

android {
    namespace = "br.com.bibliasagrada"
    compileSdk = 36

    defaultConfig {
        applicationId = "br.com.bibliasagrada"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    // O app web inteiro fica em ../../web
    sourceSets {
        getByName("main") {
            assets.srcDirs("../../web")
        }
    }
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.*:<dir>_*:!CVS:!thumbs.db:!*~"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // assinado com a chave de debug local para instalar direto no celular (uso pessoal)
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
